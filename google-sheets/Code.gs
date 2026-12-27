/**
 * Bạn Đồng Hành: nhận phiếu khảo sát từ web và ghi vào Google Sheets (Excel online).
 * Cách cài xem file HUONG-DAN.md cùng thư mục.
 *
 * Web gửi sang danh sách trang + cột, đoạn code này chỉ ghi đúng như vậy:
 *   "Ẩn danh", "Liên lạc", 10 trang trụ cột (A … K), "An toàn", "Câu hỏi", "Lịch hẹn".
 * Trang "Liên lạc" và "Lịch hẹn" có thông tin nhận ra học sinh, chỉ chia sẻ cho chuyên viên.
 * Muốn ghi chú hay làm biểu đồ thì tạo trang tính riêng: các trang trên bị ghi lại mỗi lần bấm "Lưu vào Excel online".
 */

// Đổi thành một chuỗi dài, khó đoán, rồi dán y chang vào biến SHEET_WEBHOOK_SECRET trên Vercel.
// Nếu đang cập nhật code mới: nhớ giữ lại chuỗi bí mật cũ của nhóm ở dòng này.
const SECRET = "DOI-THANH-MA-BI-MAT-CUA-NHOM";

const VERSION = 2; // web kiểm tra số này để biết code đã cập nhật chưa
const ID_HEADER = "Mã phiếu";
const COLORS = { red: "#f6d5d5", orange: "#fde3cc", yellow: "#fff3c4", green: "#dff5e6" };

// mở link Web app trên trình duyệt sẽ thấy dòng này, không lộ dữ liệu
function doGet() {
  return ContentService.createTextOutput("Bạn Đồng Hành: Apps Script đang chạy (bản " + VERSION + ").");
}

function doPost(e) {
  let body;
  try {
    body = JSON.parse(e.postData.contents);
  } catch (err) {
    return reply({ ok: false, error: "Dữ liệu gửi lên không đọc được" });
  }
  if (!body || body.secret !== SECRET || SECRET === "DOI-THANH-MA-BI-MAT-CUA-NHOM") {
    return reply({ ok: false, error: "Sai mã bí mật" });
  }

  // web kiểm tra kết nối (trang /api/kiem-tra-sheet): không ghi gì
  if (body.action === "ping") return reply({ ok: true, count: 0 });

  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(30000);
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const tabs = body.tabs || [];
    if (body.action === "upsert") {
      const n = upsert(ss, tabs, body.rows || []);
      if (n < 0) return reply({ ok: false, stale: true, error: "Trang tính khác mẫu, cần lưu lại toàn bộ" });
      return reply({ ok: true, count: n });
    }
    if (body.action === "delete") return reply({ ok: true, count: removeIds(ss, tabs, body.ids || []) });
    if (body.action === "full") return reply({ ok: true, count: full(ss, tabs, body.rows || [], body.questions) });
    return reply({ ok: false, error: "Không rõ việc cần làm" });
  } catch (err) {
    return reply({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function reply(obj) {
  obj.v = VERSION;
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// ---------- ô và trang tính ----------

// ô web gửi: chữ, số, hoặc { t: chữ, c: màu }
function cellValue(c) {
  return c !== null && typeof c === "object" ? c.t : c;
}
function cellColor(c) {
  return c !== null && typeof c === "object" ? COLORS[c.c] || null : null;
}

function pad(values, width) {
  const out = values.slice(0, width);
  while (out.length < width) out.push("");
  return out;
}

function ensureSize(sheet, rows, cols) {
  if (sheet.getMaxRows() < rows) sheet.insertRowsAfter(sheet.getMaxRows(), rows - sheet.getMaxRows());
  if (sheet.getMaxColumns() < cols) sheet.insertColumnsAfter(sheet.getMaxColumns(), cols - sheet.getMaxColumns());
}

function writeHeader(sheet, tab) {
  ensureSize(sheet, 2, tab.header.length);
  const head = sheet.getRange(1, 1, 1, tab.header.length);
  head.setValues([tab.header]);
  head.setFontWeight("bold");
  head.setBackground("#e3f6ef");
  head.setWrap(true);
  head.setVerticalAlignment("top");
  sheet.setFrozenRows(1);
  sheet.setFrozenColumns(tab.freezeCols || 0);
}

function getTab(ss, tab, withHeader) {
  let sheet = ss.getSheetByName(tab.name);
  if (!sheet) {
    sheet = ss.insertSheet(tab.name, ss.getNumSheets());
    if (tab.widths) tab.widths.forEach(function (w, i) {
      ensureSize(sheet, 1, i + 1);
      sheet.setColumnWidth(i + 1, Math.round(w * 7));
    });
  }
  if (withHeader) writeHeader(sheet, tab);
  return sheet;
}

// số dòng (tính từ 1) đang chứa mã phiếu này, không có thì 0
function findRow(sheet, id) {
  const last = sheet.getLastRow();
  const width = sheet.getLastColumn();
  if (last < 2 || width < 1) return 0;
  const col = sheet.getRange(1, 1, 1, width).getValues()[0].indexOf(ID_HEADER) + 1;
  if (col < 1) return 0;
  const ids = sheet.getRange(2, col, last - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) if (String(ids[i][0]) === id) return i + 2;
  return 0;
}

function writeRow(sheet, rowNum, tab, cells) {
  const width = tab.header.length;
  const row = pad(cells, width);
  ensureSize(sheet, rowNum, width);
  if (tab.textCols > 0) sheet.getRange(rowNum, 1, 1, Math.min(tab.textCols, width)).setNumberFormat("@");
  const range = sheet.getRange(rowNum, 1, 1, width);
  range.setValues([row.map(cellValue)]);
  range.setBackgrounds([row.map(cellColor)]);
  range.setFontWeight("normal"); // dòng chèn dưới tiêu đề hay bị đậm theo
  range.setWrap(false);
}

// ---------- các việc ----------

// dòng tiêu đề còn đúng như web gửi không (trang trống thì coi như đúng, ghi tiêu đề luôn)
function headerMatches(sheet, tab) {
  const width = sheet.getLastColumn();
  if (sheet.getLastRow() < 1 || width < 1) {
    writeHeader(sheet, tab);
    return true;
  }
  if (width !== tab.header.length) return false;
  const head = sheet.getRange(1, 1, 1, width).getValues()[0];
  for (let i = 0; i < width; i++) if (String(head[i]) !== tab.header[i]) return false;
  return true;
}

// mỗi phiếu: ghi vào các trang có tên trong row.cells, xóa khỏi các trang còn lại
// trang nào khác mẫu (code cũ, đổi câu hỏi…) thì không ghi gì, báo web lưu lại toàn bộ
function upsert(ss, tabs, rows) {
  const sheets = [];
  for (let i = 0; i < tabs.length; i++) {
    const sheet = getTab(ss, tabs[i], false);
    if (!headerMatches(sheet, tabs[i])) return -1;
    sheets.push(sheet);
  }
  rows.forEach(function (row) {
    tabs.forEach(function (tab, i) {
      const sheet = sheets[i];
      const cells = row.cells[tab.name];
      let rowNum = findRow(sheet, row.id);
      if (!cells) {
        if (rowNum) sheet.deleteRow(rowNum);
        return;
      }
      if (!rowNum) {
        // phiếu mới lên đầu, ngay dưới dòng tiêu đề
        sheet.insertRowBefore(2);
        rowNum = 2;
      }
      writeRow(sheet, rowNum, tab, cells);
    });
  });
  return rows.length;
}

function removeIds(ss, tabs, ids) {
  let count = 0;
  tabs.forEach(function (tab) {
    const sheet = ss.getSheetByName(tab.name);
    if (!sheet) return;
    ids.forEach(function (id) {
      const rowNum = findRow(sheet, id);
      if (rowNum) {
        sheet.deleteRow(rowNum);
        count++;
      }
    });
  });
  return count;
}

// xóa từng trang rồi ghi lại toàn bộ theo thứ tự web gửi (phiếu khẩn cấp, có nguy cơ lên đầu)
function full(ss, tabs, rows, questions) {
  tabs.forEach(function (tab) {
    const sheet = getTab(ss, tab, false);
    sheet.clear();
    const width = tab.header.length;
    const list = rows
      .filter(function (r) {
        return r.cells[tab.name];
      })
      .map(function (r) {
        return pad(r.cells[tab.name], width);
      });
    ensureSize(sheet, list.length + 1, width);
    writeHeader(sheet, tab);
    if (list.length > 0) {
      if (tab.textCols > 0) sheet.getRange(2, 1, list.length, Math.min(tab.textCols, width)).setNumberFormat("@");
      const range = sheet.getRange(2, 1, list.length, width);
      range.setValues(
        list.map(function (r) {
          return r.map(cellValue);
        }),
      );
      range.setBackgrounds(
        list.map(function (r) {
          return r.map(cellColor);
        }),
      );
    }
  });

  if (questions && questions.rows && questions.rows.length > 0) {
    const q = getTab(ss, { name: questions.name, header: questions.rows[0], widths: questions.widths }, false);
    q.clear();
    const width = questions.rows[0].length;
    ensureSize(q, questions.rows.length, width);
    q.getRange(1, 1, questions.rows.length, width).setValues(questions.rows);
    writeHeader(q, { header: questions.rows[0], freezeCols: 0 });
  }
  return rows.length;
}
