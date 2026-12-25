/**
 * Bạn Đồng Hành: nhận phiếu khảo sát từ web và ghi vào Google Sheets.
 * Cách cài xem file HUONG-DAN.md cùng thư mục.
 *
 * Trang "Ẩn danh": phiếu không để lại liên lạc.
 * Trang "Liên lạc": phiếu có để lại liên lạc (thông tin nhạy cảm, chỉ chia sẻ cho chuyên viên).
 * Trang "Câu hỏi": mã câu -> nội dung câu hỏi, ghi khi bấm "Chép lại toàn bộ" ở trang chuyên viên.
 */

// Đổi thành một chuỗi dài, khó đoán, rồi dán y chang vào biến SHEET_WEBHOOK_SECRET trên Vercel.
const SECRET = "DOI-THANH-MA-BI-MAT-CUA-NHOM";

const TAB_ANON = "Ẩn danh";
const TAB_CONTACT = "Liên lạc";
const TAB_QUESTIONS = "Câu hỏi";
const ID_HEADER = "Mã phiếu";

// màu nền theo mức độ (cột đầu tiên)
const COLORS = {
  "Khẩn cấp": "#f6d5d5",
  "Có nguy cơ": "#fde3cc",
  "Cần liên hệ sớm": "#fff3c4",
};

// mở link Web app trên trình duyệt sẽ thấy dòng này, không lộ dữ liệu
function doGet() {
  return ContentService.createTextOutput("Bạn Đồng Hành: Apps Script đang chạy.");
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

  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(30000);
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    if (body.action === "upsert") return reply({ ok: true, count: upsert(ss, body) });
    if (body.action === "delete") return reply({ ok: true, count: removeIds(ss, body.ids || []) });
    if (body.action === "full") return reply({ ok: true, count: full(ss, body) });
    return reply({ ok: false, error: "Không rõ việc cần làm" });
  } catch (err) {
    return reply({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// ---------- trang tính ----------

function ensureSize(sheet, rows, cols) {
  if (sheet.getMaxRows() < rows) sheet.insertRowsAfter(sheet.getMaxRows(), rows - sheet.getMaxRows());
  if (sheet.getMaxColumns() < cols) sheet.insertColumnsAfter(sheet.getMaxColumns(), cols - sheet.getMaxColumns());
}

function getTab(ss, name, header) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) sheet = ss.insertSheet(name);
  if (header) {
    ensureSize(sheet, 2, header.length);
    const range = sheet.getRange(1, 1, 1, header.length);
    range.setValues([header]);
    range.setFontWeight("bold");
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function idColumn(sheet) {
  const width = sheet.getLastColumn();
  if (width < 1) return -1;
  const header = sheet.getRange(1, 1, 1, width).getValues()[0];
  return header.indexOf(ID_HEADER) + 1; // 0 nếu không có
}

// số dòng (tính từ 1) đang chứa mã phiếu này, không có thì 0
function findRow(sheet, id) {
  const col = idColumn(sheet);
  const last = sheet.getLastRow();
  if (col < 1 || last < 2) return 0;
  const ids = sheet.getRange(2, col, last - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) if (String(ids[i][0]) === id) return i + 2;
  return 0;
}

function writeRow(sheet, rowNum, values, textCols, level) {
  const range = sheet.getRange(rowNum, 1, 1, values.length);
  if (textCols > 0) sheet.getRange(rowNum, 1, 1, textCols).setNumberFormat("@");
  range.setValues([values]);
  range.setFontWeight("normal"); // dòng chèn dưới tiêu đề hay bị đậm theo
  range.setBackground(COLORS[level] || null);
}

function pad(values, width) {
  const out = values.slice(0, width);
  while (out.length < width) out.push("");
  return out;
}

// ---------- các việc ----------

function upsert(ss, body) {
  const tabs = {};
  tabs[TAB_ANON] = getTab(ss, TAB_ANON, body.headers[TAB_ANON]);
  tabs[TAB_CONTACT] = getTab(ss, TAB_CONTACT, body.headers[TAB_CONTACT]);
  let count = 0;
  (body.rows || []).forEach(function (row) {
    const target = tabs[row.tab];
    if (!target) return;
    const width = body.headers[row.tab].length;
    const values = pad(row.values, width);
    // phiếu đổi trang (thêm/xóa liên lạc) thì xóa ở trang kia
    Object.keys(tabs).forEach(function (name) {
      if (name === row.tab) return;
      const old = findRow(tabs[name], row.id);
      if (old) tabs[name].deleteRow(old);
    });
    let rowNum = findRow(target, row.id);
    if (!rowNum) {
      // phiếu mới lên đầu, ngay dưới dòng tiêu đề
      target.insertRowBefore(2);
      rowNum = 2;
    }
    ensureSize(target, rowNum, width);
    writeRow(target, rowNum, values, body.textCols[row.tab] || 0, row.level);
    count++;
  });
  return count;
}

function removeIds(ss, ids) {
  let count = 0;
  [TAB_ANON, TAB_CONTACT].forEach(function (name) {
    const sheet = ss.getSheetByName(name);
    if (!sheet) return;
    ids.forEach(function (id) {
      const row = findRow(sheet, id);
      if (row) {
        sheet.deleteRow(row);
        count++;
      }
    });
  });
  return count;
}

// xóa 2 trang rồi ghi lại toàn bộ theo thứ tự web gửi (phiếu nguy cơ lên đầu)
function full(ss, body) {
  let count = 0;
  [TAB_ANON, TAB_CONTACT].forEach(function (name) {
    const header = body.headers[name];
    const sheet = getTab(ss, name, null);
    sheet.clear();
    const rows = (body.rows || []).filter(function (r) {
      return r.tab === name;
    });
    ensureSize(sheet, rows.length + 1, header.length);
    const head = sheet.getRange(1, 1, 1, header.length);
    head.setValues([header]);
    head.setFontWeight("bold");
    sheet.setFrozenRows(1);
    if (rows.length > 0) {
      const textCols = body.textCols[name] || 0;
      if (textCols > 0) sheet.getRange(2, 1, rows.length, textCols).setNumberFormat("@");
      const range = sheet.getRange(2, 1, rows.length, header.length);
      range.setValues(
        rows.map(function (r) {
          return pad(r.values, header.length);
        }),
      );
      range.setBackgrounds(
        rows.map(function (r) {
          const color = COLORS[r.level] || null;
          return header.map(function () {
            return color;
          });
        }),
      );
    }
    count += rows.length;
  });

  if (body.questions && body.questions.length > 0) {
    const q = getTab(ss, TAB_QUESTIONS, null);
    q.clear();
    const width = body.questions[0].length;
    ensureSize(q, body.questions.length, width);
    q.getRange(1, 1, body.questions.length, width).setValues(body.questions);
    q.getRange(1, 1, 1, width).setFontWeight("bold");
    q.setFrozenRows(1);
  }
  return count;
}
