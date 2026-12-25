import "server-only";

// tự tạo file .xlsx (1 hoặc nhiều sheet), ko cần thư viện
// xlsx thực ra là file zip chứa mấy file XML, ở đây ghi zip ko nén (vài nghìn dòng vẫn ổn)
// chữ ghi dạng inline string nên HS gõ gì Excel cũng ko hiểu thành công thức, số thì ghi dạng số để tính được

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function zip(files: { name: string; data: string }[]): Buffer {
  const parts: Buffer[] = [];
  const central: Buffer[] = [];
  let offset = 0;
  for (const f of files) {
    const name = Buffer.from(f.name, "utf8");
    const data = Buffer.from(f.data, "utf8");
    const crc = crc32(data);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4); // version cần để giải nén
    local.writeUInt16LE(0x0800, 6); // tên file UTF-8
    local.writeUInt16LE(0, 8); // ko nén
    local.writeUInt32LE(0x00210000, 10); // 1/1/1980
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    parts.push(local, name, data);

    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0);
    entry.writeUInt16LE(20, 4);
    entry.writeUInt16LE(20, 6);
    entry.writeUInt16LE(0x0800, 8);
    entry.writeUInt16LE(0, 10);
    entry.writeUInt32LE(0x00210000, 12);
    entry.writeUInt32LE(crc, 16);
    entry.writeUInt32LE(data.length, 20);
    entry.writeUInt32LE(data.length, 24);
    entry.writeUInt16LE(name.length, 28);
    entry.writeUInt32LE(offset, 42);
    central.push(entry, name);
    offset += 30 + name.length + data.length;
  }
  const centralBuf = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(centralBuf.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, centralBuf, end]);
}

// bỏ ký tự XML ko hợp lệ + escape
function esc(s: string): string {
  return s
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f￾￿]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function colName(i: number): string {
  let s = "";
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}

const XML_HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const MAIN_NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const REL_NS = "http://schemas.openxmlformats.org/package/2006/relationships";
const DOC_REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";

// 1 ô: chữ (luôn là chữ nên ko thành công thức), số, hoặc chữ có tô màu theo mức độ
export type Tone = "red" | "orange" | "yellow" | "green";
export type XCell = string | number | null | undefined | { text: string; tone: Tone };

export type XSheet = {
  name: string;
  header: string[];
  rows: XCell[][];
  widths?: number[];
  headerHeight?: number; // dòng tiêu đề dài (câu hỏi) thì cho cao hơn
  freezeCols?: number; // giữ cố định mấy cột đầu khi cuộn ngang
};

const TONE_STYLE: Record<Tone, number> = { red: 4, orange: 5, yellow: 6, green: 7 };

function cellXml(ref: string, v: XCell, header: boolean): string {
  if (header) return `<c r="${ref}" t="inlineStr" s="1"><is><t xml:space="preserve">${esc(String(v ?? ""))}</t></is></c>`;
  if (v === null || v === undefined || v === "") return "";
  if (typeof v === "number") return Number.isFinite(v) ? `<c r="${ref}" s="3"><v>${v}</v></c>` : "";
  if (typeof v === "object")
    return `<c r="${ref}" t="inlineStr" s="${TONE_STYLE[v.tone]}"><is><t xml:space="preserve">${esc(v.text)}</t></is></c>`;
  return `<c r="${ref}" t="inlineStr" s="2"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
}

function sheetXml(sh: XSheet): string {
  const all = [sh.header, ...sh.rows];
  const lastCol = colName(sh.header.length - 1);
  const rows = all
    .map((row, r) => {
      const attrs = r === 0 && sh.headerHeight ? ` ht="${sh.headerHeight}" customHeight="1"` : "";
      const cells = sh.header.map((_, c) => cellXml(`${colName(c)}${r + 1}`, row[c], r === 0)).join("");
      return `<row r="${r + 1}"${attrs}>${cells}</row>`;
    })
    .join("");
  const cols = sh.header
    .map((_, i) => `<col min="${i + 1}" max="${i + 1}" width="${sh.widths?.[i] ?? 18}" customWidth="1"/>`)
    .join("");
  const x = sh.freezeCols ?? 0;
  const pane = x
    ? `<pane xSplit="${x}" ySplit="1" topLeftCell="${colName(x)}2" activePane="bottomRight" state="frozen"/>`
    : `<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>`;
  return `${XML_HEAD}<worksheet xmlns="${MAIN_NS}"><sheetViews><sheetView workbookViewId="0">${pane}</sheetView></sheetViews><cols>${cols}</cols><sheetData>${rows}</sheetData><autoFilter ref="A1:${lastCol}${all.length}"/></worksheet>`;
}

const STYLES = `${XML_HEAD}<styleSheet xmlns="${MAIN_NS}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="7"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE3F6EF"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFDE2E0"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFE2CC"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFF3D1"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFDFF5E6"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="8"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf applyAlignment="1"><alignment vertical="top" horizontal="center"/></xf><xf fontId="1" fillId="3" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf fontId="1" fillId="4" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf fillId="5" applyFill="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf fillId="6" applyFill="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs></styleSheet>`;

// tên sheet: tối đa 31 ký tự, ko có \ / ? * [ ] : ' và ko trùng nhau
function sheetNames(sheets: XSheet[]): string[] {
  const used = new Set<string>();
  return sheets.map((sh) => {
    const base = sh.name.normalize("NFC").replace(/[\\/?*[\]:']/g, " ").trim().slice(0, 31) || "Sheet";
    let name = base;
    for (let i = 2; used.has(name.toLowerCase()); i++) name = `${base.slice(0, 28)} ${i}`;
    used.add(name.toLowerCase());
    return name;
  });
}

export function buildWorkbook(sheets: XSheet[]): Buffer {
  const names = sheetNames(sheets);
  const overrides = sheets
    .map(
      (_, i) =>
        `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
    )
    .join("");
  const sheetTags = names.map((n, i) => `<sheet name="${esc(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("");
  const filters = sheets
    .map(
      (sh, i) =>
        `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${esc(names[i])}'!$A$1:$${colName(
          sh.header.length - 1,
        )}$${sh.rows.length + 1}</definedName>`,
    )
    .join("");
  const rels = sheets
    .map((_, i) => `<Relationship Id="rId${i + 1}" Type="${DOC_REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`)
    .join("");

  return zip([
    {
      name: "[Content_Types].xml",
      data: `${XML_HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${overrides}<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
    },
    {
      name: "_rels/.rels",
      data: `${XML_HEAD}<Relationships xmlns="${REL_NS}"><Relationship Id="rId1" Type="${DOC_REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    },
    {
      name: "xl/workbook.xml",
      data: `${XML_HEAD}<workbook xmlns="${MAIN_NS}" xmlns:r="${DOC_REL}"><sheets>${sheetTags}</sheets><definedNames>${filters}</definedNames></workbook>`,
    },
    {
      name: "xl/_rels/workbook.xml.rels",
      data: `${XML_HEAD}<Relationships xmlns="${REL_NS}">${rels}<Relationship Id="rId${sheets.length + 1}" Type="${DOC_REL}/styles" Target="styles.xml"/></Relationships>`,
    },
    ...sheets.map((sh, i) => ({ name: `xl/worksheets/sheet${i + 1}.xml`, data: sheetXml(sh) })),
    { name: "xl/styles.xml", data: STYLES },
  ]);
}

// file 1 sheet (giữ cho chỗ cũ dùng)
export function buildXlsx(sheetName: string, header: string[], rows: string[][], widths: number[] = []): Buffer {
  return buildWorkbook([{ name: sheetName, header, rows, widths }]);
}
