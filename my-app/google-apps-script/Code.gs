/**
 * BEML — Hydraulic Hose / Fitting / Sleeve web bridge
 * ----------------------------------------------------
 * วางไฟล์นี้ใน Google Sheet → Extensions → Apps Script
 * ตั้งค่า SHEET_ID และ SHARED_TOKEN ด้านล่าง แล้ว Deploy เป็น Web app
 * (Execute as: Me, Who has access: Anyone)
 */

const SHEET_ID = "19GQvLhbseGOaCEvVRhnRP6dX2xTnYcumeDJiquIFdnM";
const SHARED_TOKEN = "PUT-A-LONG-RANDOM-TOKEN-HERE";
const INVENTORY_TAB = "Inventory";
const INPUT_TAB = "Input";
const OUTPUT_TAB = "Output";
const COUNT_TAB = "PrintCheckSessions";
const PRINTCHECK_TAB = "PrintCheck";
const PHOTO_FOLDER_ID = ""; // ไม่บังคับ: ID โฟลเดอร์ Drive สำหรับเก็บรูปงาน

const COUNT_HEADERS = [
  "sessionId",
  "วันที่",
  "ผู้บันทึก",
  "รอบ",
  "Code",
  "รายการ",
  "ระบบ",
  "คงเหลือในระบบ",
  "นับจริง",
  "ผลต่าง",
  "หมายเหตุ",
  "ปรับสต็อก",
  "หมายเหตุรอบ",
  "createdAt",
];

function doGet() {
  return jsonResponse({
    ok: true,
    service: "BEML Hydraulic Hose bridge",
    now: new Date().toISOString(),
  });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    if (!body.token || body.token !== SHARED_TOKEN) {
      throw new Error("Token ไม่ถูกต้อง");
    }
    if (String(SHARED_TOKEN).indexOf("PUT-A-") === 0) {
      throw new Error("ยังไม่ได้ตั้งค่า SHARED_TOKEN ใน Apps Script");
    }

    lock.waitLock(30000);
    let result;
    switch (body.type) {
      case "input":
        result = handleInput(body);
        break;
      case "output":
        result = handleOutput(body);
        break;
      case "count":
        result = handleCount(body);
        break;
      case "create-item":
        result = handleCreateItem(body);
        break;
      default:
        throw new Error("ไม่รู้จักประเภทคำขอ: " + body.type);
    }
    return jsonResponse({ ok: true, ...result });
  } catch (error) {
    return jsonResponse({ ok: false, error: error.message || String(error) });
  } finally {
    try {
      lock.releaseLock();
    } catch (ignored) {}
  }
}

/* ------------------------------------------------------------------ */
/* Shared helpers                                                      */
/* ------------------------------------------------------------------ */

function jsonResponse(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function spreadsheet() {
  return SpreadsheetApp.openById(SHEET_ID);
}

function getSheet(name) {
  const sheet = spreadsheet().getSheetByName(name);
  if (!sheet) throw new Error('ไม่พบแท็บ "' + name + '" ใน Google Sheet');
  return sheet;
}

function readHeaderMap(sheet) {
  const lastColumn = Math.max(sheet.getLastColumn(), 1);
  const headers = sheet.getRange(1, 1, 1, lastColumn).getValues()[0];
  const map = {};
  headers.forEach(function (header, index) {
    const name = String(header || "").trim();
    if (name) map[name] = index + 1;
  });
  return map;
}

function requireHeader(map, name, label) {
  if (!map[name]) throw new Error('ไม่พบคอลัมน์ "' + (label || name) + '" ในชีต');
  return map[name];
}

function ensureHeaders(sheet, names) {
  const map = readHeaderMap(sheet);
  const missing = names.filter(function (name) { return !map[name]; });
  if (!missing.length) return map;
  const lastColumn = Math.max(sheet.getLastColumn(), 1);
  sheet.getRange(1, lastColumn + 1, 1, missing.length).setValues([missing]);
  sheet.getRange(1, lastColumn + 1, 1, missing.length).setFontWeight("bold");
  return readHeaderMap(sheet);
}

function appendByHeaders(sheet, data) {
  const map = readHeaderMap(sheet);
  const width = Math.max.apply(null, Object.keys(map).map(function (key) { return map[key]; }));
  const row = [];
  for (let i = 1; i <= width; i++) row.push("");
  Object.keys(data).forEach(function (key) {
    if (map[key]) row[map[key] - 1] = data[key];
  });
  sheet.appendRow(row);
}

function findInventoryRow(sheet, map, code) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return null;
  const codeColumn = requireHeader(map, "รหัส+Code");
  const values = sheet.getRange(2, 1, lastRow - 1, Math.max(sheet.getLastColumn(), 1)).getValues();
  for (let i = 0; i < values.length; i++) {
    if (String(values[i][codeColumn - 1] || "").trim() === String(code || "").trim()) {
      return { rowNumber: i + 2, values: values[i] };
    }
  }
  return null;
}

function toNumber(value) {
  const number = parseFloat(String(value === undefined || value === null ? "" : value).replace(/,/g, ""));
  return isNaN(number) ? 0 : number;
}

function requireNumber(value, label, min) {
  const number = parseFloat(String(value === undefined || value === null ? "" : value));
  if (isNaN(number)) throw new Error(label + "ไม่ถูกต้อง");
  if (min !== undefined && number < min) throw new Error(label + "ต้องไม่น้อยกว่า " + min);
  return number;
}

function requireText(value, label) {
  const text = String(value === undefined || value === null ? "" : value).trim();
  if (!text) throw new Error("กรุณากรอก" + label);
  return text;
}

function parseDate(value) {
  const text = String(value || "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return new Date(text + "T12:00:00+07:00");
  const date = new Date(text);
  if (isNaN(date.getTime())) return new Date();
  return date;
}

function thaiDate(date) {
  return (
    Utilities.formatDate(date, "Asia/Bangkok", "d/M/") +
    (Number(Utilities.formatDate(date, "Asia/Bangkok", "yyyy")) + 543)
  );
}

function thaiDateTime(date) {
  return (
    thaiDate(date) + " " + Utilities.formatDate(date, "Asia/Bangkok", "H:mm:ss")
  );
}

function isoDate(date) {
  return date.toISOString();
}

function nextNumericId(sheet, columnIndex) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return 1;
  const values = sheet.getRange(2, columnIndex, lastRow - 1, 1).getValues();
  let max = 0;
  for (let i = 0; i < values.length; i++) {
    const number = parseInt(String(values[i][0] || "").replace(/[^0-9]/g, ""), 10);
    if (!isNaN(number) && number > max) max = number;
  }
  return max + 1;
}

function categorizeSystem(name) {
  const upper = String(name || "").toUpperCase();
  if (/HOSE SIZE/.test(upper)) return "Hose (สายไฮดรอลิก)";
  if (/SLEEVE|FERRULE/.test(upper)) return "Sleeve (ปลอกย้ำ)";
  if (/KOBELCO/.test(upper)) return "Fitting KOBELCO";
  if (/JIC|\bGJS/.test(upper)) return "Fitting JIC";
  if (/SAE|GSA|GMMN|GORS/.test(upper)) return "Fitting SAE Flange";
  if (/BSPP|GBS/.test(upper)) return "Fitting BSPP";
  return "Fitting อื่น ๆ";
}

function inventorySnapshot(sheet, map, itemRow) {
  const balanceColumn = map["จำนวนคงเหลือ"];
  const receivedColumn = map["จำนวนรับเข้า"];
  const issuedColumn = map["จำนวนเบิกออก"];
  const priceColumn = map["ราคาต่อหน่วย"];
  const name = String(itemRow.values[map["รายการ"] - 1] || "").trim();
  return {
    rowNumber: itemRow.rowNumber,
    code: String(itemRow.values[map["รหัส+Code"] - 1] || "").trim(),
    short: String(itemRow.values[(map["รหัส"] || map["รหัส+Code"]) - 1] || "").trim(),
    pn: String(itemRow.values[(map["รหัส/Code"] || map["รหัส+Code"]) - 1] || "").trim(),
    name: name,
    system: map["ระบบ"] || map["หมวด"]
      ? String(itemRow.values[(map["ระบบ"] || map["หมวด"]) - 1] || "").trim()
      : categorizeSystem(name),
    unit: String(itemRow.values[(map["หน่วยนับ"] || map["รหัส+Code"]) - 1] || "").trim(),
    balance: balanceColumn ? toNumber(itemRow.values[balanceColumn - 1]) : 0,
    received: receivedColumn ? toNumber(itemRow.values[receivedColumn - 1]) : 0,
    issued: issuedColumn ? toNumber(itemRow.values[issuedColumn - 1]) : 0,
    price: priceColumn ? toNumber(itemRow.values[priceColumn - 1]) : 0,
  };
}

function updateInventoryNumbers(sheet, map, snapshot, nextValues) {
  const updates = [
    ["จำนวนคงเหลือ", nextValues.balance],
    ["จำนวนรับเข้า", nextValues.received],
    ["จำนวนเบิกออก", nextValues.issued],
    ["ราคาต่อหน่วย", nextValues.price],
    ["มูลค่ารวม", nextValues.balance * nextValues.price],
  ];
  updates.forEach(function (pair) {
    const column = map[pair[0]];
    if (column) sheet.getRange(snapshot.rowNumber, column).setValue(pair[1]);
  });
}

function statusOf(balance, min) {
  if (balance <= 0) return "Out";
  if (balance < min) return "Low";
  return "Normal";
}

/* ------------------------------------------------------------------ */
/* Input                                                               */
/* ------------------------------------------------------------------ */

function handleInput(payload) {
  const recorder = requireText(payload.recorder, "ชื่อผู้บันทึก");
  const qty = requireNumber(payload.qty, "จำนวนรับเข้า", 0.0001);
  const unitPrice = payload.unitPrice === undefined ? 0 : requireNumber(payload.unitPrice, "ราคาต่อหน่วย", 0);
  const itemCode = requireText(payload.itemCode, "รหัสอะไหล่");
  const date = parseDate(payload.date);

  const inventorySheet = getSheet(INVENTORY_TAB);
  const inventoryMap = readHeaderMap(inventorySheet);
  const itemRow = findInventoryRow(inventorySheet, inventoryMap, itemCode);
  if (!itemRow) throw new Error("ไม่พบรหัส " + itemCode + " ใน Inventory");

  const item = inventorySnapshot(inventorySheet, inventoryMap, itemRow);
  const nextBalance = item.balance + qty;
  const nextReceived = item.received + qty;
  const nextPrice = unitPrice > 0 ? unitPrice : item.price;
  updateInventoryNumbers(inventorySheet, inventoryMap, item, {
    balance: nextBalance,
    received: nextReceived,
    issued: item.issued,
    price: nextPrice,
  });

  if (payload.po && inventoryMap["PO ล่าสุด"]) {
    inventorySheet.getRange(itemRow.rowNumber, inventoryMap["PO ล่าสุด"]).setValue(payload.po);
  }
  if (payload.vendor && inventoryMap["ร้าน"]) {
    inventorySheet.getRange(itemRow.rowNumber, inventoryMap["ร้าน"]).setValue(payload.vendor);
  }

  const inputSheet = getSheet(INPUT_TAB);
  const inputMap = readHeaderMap(inputSheet);
  const total = qty * (unitPrice > 0 ? unitPrice : item.price);
  appendByHeaders(inputSheet, {
    "ลำดับที่": Utilities.getUuid(),
    "วัน/เดือน/ปี และเวลาที่บันทึก": thaiDateTime(date),
    "รหัส/Code": item.short,
    "P/N": item.pn,
    "รายการอะไหล่": item.name,
    "ระบบ": item.system,
    "ที่ตั้ง/จัดเก็บ": itemRow.values[inventoryMap["ที่ตั้ง/จัดเก็บ"] - 1] || "",
    "รูปภาพสินค้า": "",
    "จำนวนรับเข้า": qty,
    "หน่วยนับ": item.unit,
    "ราคาต่อหน่วย (บาท)": unitPrice,
    "ราคารวม (บาท)": total,
    "ผู้บันทึก": recorder,
    "ลงนามผู้บันทึก": "",
    "จำนวนคงเหลือ": nextBalance,
    "PO ล่าสุด": payload.po || "",
    "ร้าน": payload.vendor || "",
  });

  return {
    message: "รับเข้า " + itemCode + " จำนวน " + qty + " " + item.unit + " แล้ว",
    result: {
      newBalance: nextBalance,
      input: {
        id: Utilities.getUuid(),
        seq: 0,
        date: isoDate(date),
        itemCode: item.code,
        itemShort: item.short,
        itemName: item.name,
        qty: qty,
        unit: item.unit,
        unitPrice: unitPrice,
        total: total,
        recorder: recorder,
        po: payload.po || "",
        vendor: payload.vendor || "",
        note: payload.note || "",
        balanceAfter: nextBalance,
        createdAt: new Date().toISOString(),
      },
    },
  };
}

/* ------------------------------------------------------------------ */
/* Output / assembly                                                   */
/* ------------------------------------------------------------------ */

function resolveInventoryItem(itemCode) {
  const sheet = getSheet(INVENTORY_TAB);
  const map = readHeaderMap(sheet);
  const row = findInventoryRow(sheet, map, itemCode);
  if (!row) throw new Error("ไม่พบรหัส " + itemCode + " ใน Inventory");
  return { sheet: sheet, map: map, snapshot: inventorySnapshot(sheet, map, row), row: row };
}

function handleOutput(payload) {
  const recorder = requireText(payload.recorder, "ชื่อผู้บันทึก");
  const hoseCode = requireText(payload.hoseCode, "Hose");
  const hoseQty = requireNumber(payload.hoseQty, "จำนวน Hose", 0.0001);
  const date = parseDate(payload.date);

  const hose = resolveInventoryItem(hoseCode);
  const f1 = payload.fitting1Code ? resolveInventoryItem(payload.fitting1Code) : null;
  const f1Qty = payload.fitting1Code ? requireNumber(payload.fitting1Qty, "จำนวน Fitting 1", 0.0001) : 0;
  const f2 = payload.fitting2Code ? resolveInventoryItem(payload.fitting2Code) : null;
  const f2Qty = payload.fitting2Code ? requireNumber(payload.fitting2Qty, "จำนวน Fitting 2", 0.0001) : 0;
  const sleeve = payload.sleeveCode ? resolveInventoryItem(payload.sleeveCode) : null;
  const sleeveQty = payload.sleeveCode ? requireNumber(payload.sleeveQty, "จำนวน Sleeve", 0.0001) : 0;

  const deductions = {};
  function addDeduction(entry, qty, label) {
    if (!entry) return;
    const key = entry.snapshot.code;
    if (!deductions[key]) {
      deductions[key] = {
        entry: entry,
        qty: 0,
        labels: [],
      };
    }
    deductions[key].qty += qty;
    deductions[key].labels.push(label);
  }
  addDeduction(hose, hoseQty, "Hose");
  addDeduction(f1, f1Qty, "Fitting 1");
  addDeduction(f2, f2Qty, "Fitting 2");
  addDeduction(sleeve, sleeveQty, "Sleeve");

  Object.keys(deductions).forEach(function (code) {
    const entry = deductions[code];
    if (entry.entry.snapshot.balance < entry.qty) {
      throw new Error(
        entry.entry.snapshot.code +
          " คงเหลือ " +
          entry.entry.snapshot.balance +
          " " +
          entry.entry.snapshot.unit +
          " — ไม่พอสำหรับ " +
          entry.qty
      );
    }
  });

  const newBalances = {};
  Object.keys(deductions).forEach(function (code) {
    const entry = deductions[code];
    const nextBalance = entry.entry.snapshot.balance - entry.qty;
    const nextIssued = entry.entry.snapshot.issued + entry.qty;
    updateInventoryNumbers(entry.entry.sheet, entry.entry.map, entry.entry.snapshot, {
      balance: nextBalance,
      received: entry.entry.snapshot.received,
      issued: nextIssued,
      price: entry.entry.snapshot.price,
    });
    newBalances[code] = nextBalance;
  });

  const code = String(payload.code || "").trim() || defaultAssemblyCode(date, hose.snapshot, f1, f2, payload.angle);
  const totalValue =
    hoseQty * hose.snapshot.price +
    f1Qty * (f1 ? f1.snapshot.price : 0) +
    f2Qty * (f2 ? f2.snapshot.price : 0) +
    sleeveQty * (sleeve ? sleeve.snapshot.price : 0);

  let photoUrl = "";
  if (payload.photoDataUrl) {
    try {
      photoUrl = savePhoto(payload.photoDataUrl, code);
    } catch (photoError) {
      // งานต้องบันทึกได้แม้รูปอัปโหลดไม่ได้
      photoUrl = "";
    }
  }

  const outputSheet = getSheet(OUTPUT_TAB);
  const outputMap = ensureHeaders(outputSheet, ["ผู้บันทึก", "createdAt"]);
  const idColumn = outputMap["idOder"] || outputMap["idOrder"] || outputMap["ID"];
  const id = idColumn ? nextNumericId(outputSheet, idColumn) : Utilities.getUuid();
  appendByHeaders(outputSheet, {
    "idOder": id,
    "วันที่ผลิต": thaiDate(date),
    "Code": code,
    "Hose/M": hose.snapshot.code,
    "จำนวนH": hoseQty,
    "FITTING 1": f1 ? f1.snapshot.code : "",
    "จำนวนF1": f1Qty || "",
    "FITTING 2": f2 ? f2.snapshot.code : "",
    "จำนวนF2": f2Qty || "",
    "SleeveNo": sleeve ? sleeve.snapshot.code : "",
    "จำนวนS": sleeveQty || "",
    "องศา": payload.angle || "0",
    "Picture": photoUrl,
    "หมายเหตุ": payload.note || "",
    "W/O": payload.workOrder || "",
    "แผนก": payload.department || "",
    "เบิกใช้งาน": payload.purpose || "",
    "วันที่": Utilities.formatDate(date, "Asia/Bangkok", "d"),
    "ผู้บันทึก": recorder,
    "createdAt": new Date().toISOString(),
  });

  return {
    message: "บันทึกงาน " + code + " และตัดสต็อกแล้ว",
    result: {
      newBalances: newBalances,
      output: {
        id: String(id),
        seq: Number(id) || 0,
        date: isoDate(date),
        code: code,
        hoseCode: hose.snapshot.code,
        hoseName: hose.snapshot.name,
        hoseQty: hoseQty,
        hoseUnit: hose.snapshot.unit,
        fitting1Code: f1 ? f1.snapshot.code : "",
        fitting1Name: f1 ? f1.snapshot.name : "",
        fitting1Qty: f1Qty,
        fitting2Code: f2 ? f2.snapshot.code : "",
        fitting2Name: f2 ? f2.snapshot.name : "",
        fitting2Qty: f2Qty,
        sleeveCode: sleeve ? sleeve.snapshot.code : "",
        sleeveName: sleeve ? sleeve.snapshot.name : "",
        sleeveQty: sleeveQty,
        angle: payload.angle || "0",
        department: payload.department || "",
        workOrder: payload.workOrder || "",
        purpose: payload.purpose || "",
        note: payload.note || "",
        recorder: recorder,
        photoUrl: photoUrl,
        totalValue: totalValue,
        createdAt: new Date().toISOString(),
      },
    },
  };
}

function fittingToken(short) {
  const match = String(short || "").match(/^[A-Za-z]+/);
  return match ? match[0].toUpperCase() : String(short || "").slice(0, 3).toUpperCase();
}

function defaultAssemblyCode(date, hose, f1, f2, angle) {
  const day = Utilities.formatDate(date, "Asia/Bangkok", "dd");
  return (
    day +
    " " +
    hose.short +
    " " +
    (f1 ? fittingToken(f1.snapshot.short) : "") +
    " " +
    (f2 ? fittingToken(f2.snapshot.short) : "") +
    " " +
    (angle || "0")
  )
    .replace(/\s+/g, " ")
    .trim();
}

function savePhoto(dataUrl, code) {
  const match = String(dataUrl).match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
  if (!match) throw new Error("รูปแบบรูปไม่ถูกต้อง");
  const bytes = Utilities.base64Decode(match[2]);
  const blob = Utilities.newBlob(bytes, match[1], "beml-" + code.replace(/[^\w-]+/g, "-") + "-" + Date.now() + ".jpg");
  let file;
  if (PHOTO_FOLDER_ID) {
    file = DriveApp.getFolderById(PHOTO_FOLDER_ID).createFile(blob);
  } else {
    file = DriveApp.createFile(blob);
  }
  try {
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (ignored) {}
  return "https://drive.google.com/uc?export=view&id=" + file.getId();
}

/* ------------------------------------------------------------------ */
/* PrintCheck / stock count                                            */
/* ------------------------------------------------------------------ */

function ensureCountSheet() {
  const book = spreadsheet();
  let sheet = book.getSheetByName(COUNT_TAB);
  if (!sheet) {
    sheet = book.insertSheet(COUNT_TAB);
    sheet.getRange(1, 1, 1, COUNT_HEADERS.length).setValues([COUNT_HEADERS]);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, COUNT_HEADERS.length).setFontWeight("bold");
    sheet.autoResizeColumns(1, COUNT_HEADERS.length);
  }
  return sheet;
}

function handleCount(payload) {
  const recorder = requireText(payload.recorder, "ชื่อผู้บันทึก");
  if (!Array.isArray(payload.lines) || payload.lines.length === 0) {
    throw new Error("ยังไม่มีรายการที่นับ");
  }
  if (payload.lines.length > 500) throw new Error("จำนวนรายการนับเกิน 500");

  const inventorySheet = getSheet(INVENTORY_TAB);
  const inventoryMap = readHeaderMap(inventorySheet);
  const date = parseDate(payload.date);
  const createdAt = new Date().toISOString();
  const sessionId = Utilities.getUuid();
  const adjust = Boolean(payload.adjust);
  const lines = [];

  payload.lines.forEach(function (line) {
    const itemRow = findInventoryRow(inventorySheet, inventoryMap, line.code);
    if (!itemRow) throw new Error("ไม่พบรหัส " + line.code + " ใน Inventory");
    const item = inventorySnapshot(inventorySheet, inventoryMap, itemRow);
    const counted = requireNumber(line.counted, "จำนวนนับจริง", 0);
    const difference = counted - item.balance;
    lines.push({
      code: item.code,
      name: item.name,
      system: item.system,
      bookBalance: item.balance,
      counted: counted,
      difference: difference,
      note: line.note || "",
      rowNumber: itemRow.rowNumber,
    });
    if (adjust) {
      updateInventoryNumbers(inventorySheet, inventoryMap, item, {
        balance: counted,
        received: item.received,
        issued: item.issued,
        price: item.price,
      });
    }
  });

  const countSheet = ensureCountSheet();
  const rows = lines.map(function (line) {
    return {
      sessionId: sessionId,
      "วันที่": thaiDate(date),
      "ผู้บันทึก": recorder,
      "รอบ": payload.scope || "ทั้งหมด",
      "Code": line.code,
      "รายการ": line.name,
      "ระบบ": line.system,
      "คงเหลือในระบบ": line.bookBalance,
      "นับจริง": line.counted,
      "ผลต่าง": line.difference,
      "หมายเหตุ": line.note,
      "ปรับสต็อก": adjust ? "TRUE" : "FALSE",
      "หมายเหตุรอบ": payload.note || "",
      "createdAt": createdAt,
    };
  });
  rows.forEach(function (row) {
    appendByHeaders(countSheet, row);
  });

  updatePrintCheckTab(lines);

  const differences = lines.filter(function (line) {
    return line.difference !== 0;
  });
  return {
    message: "บันทึกนับสต็อก " + lines.length + " รายการแล้ว",
    result: {
      count: {
        id: sessionId,
        date: isoDate(date),
        recorder: recorder,
        scope: payload.scope || "ทั้งหมด",
        adjust: adjust,
        note: payload.note || "",
        lines: lines.map(function (line) {
          return {
            code: line.code,
            name: line.name,
            system: line.system,
            bookBalance: line.bookBalance,
            counted: line.counted,
            difference: line.difference,
            note: line.note,
          };
        }),
        countedCount: lines.length,
        differenceCount: differences.length,
        shortageCount: differences.filter(function (line) { return line.difference < 0; }).length,
        surplusCount: differences.filter(function (line) { return line.difference > 0; }).length,
        createdAt: createdAt,
      },
    },
  };
}

function updatePrintCheckTab(lines) {
  const sheet = spreadsheet().getSheetByName(PRINTCHECK_TAB);
  if (!sheet || sheet.getLastRow() < 2) return;
  const map = readHeaderMap(sheet);
  const codeColumn = map["รหัส+Code"] || map["รหัส"] || map["รหัส/Code"];
  const countedColumn = map["นับจริง"];
  if (!codeColumn || !countedColumn) return;
  const values = sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getValues();
  const byCode = {};
  lines.forEach(function (line) {
    byCode[line.code] = line.counted;
  });
  for (let i = 0; i < values.length; i++) {
    const code = String(values[i][codeColumn - 1] || "").trim();
    if (Object.prototype.hasOwnProperty.call(byCode, code)) {
      sheet.getRange(i + 2, countedColumn).setValue(byCode[code]);
    }
  }
}

/* ------------------------------------------------------------------ */
/* Create inventory item                                               */
/* ------------------------------------------------------------------ */

function handleCreateItem(payload) {
  const code = requireText(payload.code, "รหัส+Code");
  const name = requireText(payload.name, "รายการอะไหล่");
  const inventorySheet = getSheet(INVENTORY_TAB);
  const map = ensureHeaders(inventorySheet, ["ที่ตั้ง/จัดเก็บ"]);
  if (findInventoryRow(inventorySheet, map, code)) {
    throw new Error("มีรหัส " + code + " อยู่แล้ว");
  }

  const idColumn = map["IDinv"] || map["ID"];
  const nextId = idColumn ? nextNumericId(inventorySheet, idColumn) : inventorySheet.getLastRow();
  const short = String(payload.short || code).trim();
  const unit = String(payload.unit || "ชิ้น").trim();
  const price = payload.price ? requireNumber(payload.price, "ราคาต่อหน่วย", 0) : 0;
  const min = payload.min ? requireNumber(payload.min, "MIN", 0) : 0;
  const max = payload.max ? requireNumber(payload.max, "MAX", 0) : 0;
  const barcode =
    "https://barcode.tec-it.com/barcode.ashx?data=" +
    encodeURIComponent(code) +
    "&code=Code128&dpi=96&datasepator=";

  appendByHeaders(inventorySheet, {
    "IDinv": nextId,
    "Picture": "",
    "รหัส+Code": code,
    "รหัส": short,
    "รหัส/Code": payload.pn || code,
    "รายการ": name,
    "จำนวนรับเข้า": 0,
    "หน่วยนับ": unit,
    "ราคาต่อหน่วย": price,
    "จำนวนเบิกออก": 0,
    "จำนวนคงเหลือ": 0,
    "มูลค่ารวม": 0,
    "MAX": max,
    "MIN": min,
    "การดำเนินการ": "",
    "หมายเหตุ": "",
    "Bar_code": barcode,
    "ที่ตั้ง/จัดเก็บ": payload.location || "",
  });

  return {
    message: "เพิ่มรายการ " + code + " แล้ว",
    result: {
      item: {
        id: String(nextId),
        code: code,
        short: short,
        pn: payload.pn || code,
        name: name,
        system: payload.system || "Fitting อื่น ๆ",
        unit: unit,
        balance: 0,
        received: 0,
        issued: 0,
        price: price,
        value: 0,
        min: min,
        max: max,
        action: "-",
        note: "",
        incoming: 0,
        po: "",
        shop: "",
        barcode: barcode,
        image: "",
        location: payload.location || "",
        status: "Out",
      },
    },
  };
}
