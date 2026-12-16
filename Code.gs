/**
 * Allison.EU 旅行記帳本 — Google 試算表同步程式
 * 貼到：試算表 → 擴充功能 → Apps Script，然後「部署 → 新增部署作業 → 網頁應用程式」
 * 執行身分：我；誰可以存取：所有人
 */
const SHEET = '記帳App';
const HEAD = ['id', '日期', '國家', '旅程', '項目', '分類', '幣別', '原幣金額', '幾人分帳', '匯率', '我實際出的(NT$)', '備註'];
const KEY = ''; // 可選：設一組密碼，網頁設定裡也要填同一組

function sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET);
  if (!sh) {
    sh = ss.insertSheet(SHEET);
    sh.appendRow(HEAD);
    sh.getRange(1, 1, 1, HEAD.length).setFontWeight('bold').setBackground('#4F5BD5').setFontColor('#ffffff');
    sh.setFrozenRows(1);
  }
  return sh;
}
function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
function rowOf_(e) {
  const twd = Math.round((Number(e.amount) * Number(e.rate)) / (Number(e.split) || 1));
  return [e.id, e.date, e.country, e.trip, e.item, e.category, e.currency, Number(e.amount), Number(e.split) || 1, Number(e.rate), twd, e.note || ''];
}
function list_() {
  const v = sheet_().getDataRange().getValues();
  return v.slice(1).filter(r => r[0]).map(r => ({
    id: String(r[0]),
    date: r[1] instanceof Date ? Utilities.formatDate(r[1], Session.getScriptTimeZone(), 'yyyy-MM-dd') : String(r[1]),
    country: r[2], trip: r[3], item: r[4], category: r[5], currency: r[6],
    amount: Number(r[7]), split: Number(r[8]) || 1, rate: Number(r[9]), note: r[11] || '',
  }));
}
function find_(sh, id) {
  const ids = sh.getRange(1, 1, sh.getLastRow(), 1).getValues();
  for (let i = 1; i < ids.length; i++) if (String(ids[i][0]) === String(id)) return i + 1;
  return -1;
}

function doGet(e) {
  if (KEY && e.parameter.key !== KEY) return out_({ error: '密碼錯誤' });
  return out_({ ok: true, items: list_() });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const body = JSON.parse(e.postData.contents);
    if (KEY && body.key !== KEY) return out_({ error: '密碼錯誤' });
    const sh = sheet_();
    if (body.action === 'save') {
      const r = find_(sh, body.item.id);
      const row = rowOf_(body.item);
      if (r > 0) sh.getRange(r, 1, 1, row.length).setValues([row]);
      else sh.appendRow(row);
      sh.getRange(2, 2, Math.max(1, sh.getLastRow() - 1), 1).setNumberFormat('yyyy-mm-dd');
    } else if (body.action === 'delete') {
      const r = find_(sh, body.id);
      if (r > 0) sh.deleteRow(r);
    } else if (body.action === 'clear') {
      if (sh.getLastRow() > 1) sh.deleteRows(2, sh.getLastRow() - 1);
    }
    return out_({ ok: true });
  } catch (err) {
    return out_({ error: String(err) });
  } finally {
    lock.releaseLock();
  }
}
