/**
 * GK_WEB_BOOKING: receives answers from the website's booking pop-up
 * (js/booking-form.js) and adds one row per lead.
 *
 * Paste this into the sheet's Apps Script editor (Extensions > Apps
 * Script), replacing the old code, then publish it as a NEW VERSION of
 * the existing deployment so the web address the site uses stays the same.
 *
 * Columns are matched by their header name, so existing rows stay where
 * they are and any missing column is added on the right automatically.
 */

const SHEET_NAME = "Sheet1";

// Sends you an email for every new lead, so you hear about it straight
// away. Set to "" to switch the emails off.
const NOTIFY_EMAIL = "gautamkhetwani29@gmail.com";

// Header name -> where its value comes from in what the website sends.
const COLUMNS = [
  ["Timestamp",      () => new Date()],
  ["Ad Spend",       (d) => d.spend],
  ["ROAS",           (d) => d.roas],                           // only the old form asked this
  ["Bottleneck",     (d) => (d.objective ? "" : d.bottleneck)], // old form; new leads use Objective
  ["Website",        (d) => d.site],
  ["Name",           (d) => d.name],
  ["Brand",          (d) => d.brand],
  ["Email",          (d) => d.email],
  ["WhatsApp",       (d) => d.whatsapp],
  ["Role",           (d) => d.role],
  ["Objective",      (d) => d.objective],
  ["Support Needed", (d) => d.support],
  ["Source",         (d) => d.source],
];

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000); // two leads at the same moment never overwrite each other
  try {
    const data = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(SHEET_NAME) || ss.getSheets()[0];
    const headers = ensureHeaders_(sheet);

    const byName = {};
    COLUMNS.forEach(([name, pick]) => { byName[name] = pick; });
    const row = headers.map((h) => (byName[h] ? safe_(byName[h](data)) : ""));
    sheet.appendRow(row);

    if (NOTIFY_EMAIL && data.email) notify_(data);
    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

// Run this once from the Apps Script editor (pick it in the function
// menu, click Run) to add the new column headers before any lead arrives.
function setupColumns() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ensureHeaders_(ss.getSheetByName(SHEET_NAME) || ss.getSheets()[0]);
}

// Adds any missing column headers to row 1, keeping existing ones in place.
function ensureHeaders_(sheet) {
  const lastCol = Math.max(sheet.getLastColumn(), 1);
  let headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(String);
  if (!headers.some(Boolean)) headers = [];
  COLUMNS.forEach(([name]) => { if (headers.indexOf(name) === -1) headers.push(name); });
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight("bold");
  sheet.setFrozenRows(1);
  return headers;
}

// Text that starts with = + - or @ would be read as a formula (a WhatsApp
// number like "+91 98..." included), so it is stored as plain text.
function safe_(value) {
  if (value === undefined || value === null) return "";
  if (value instanceof Date) return value;
  const s = String(value).trim().slice(0, 500);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function notify_(d) {
  const lines = [
    "Name: " + (d.name || ""),
    "Brand: " + (d.brand || ""),
    "Email: " + (d.email || ""),
    "WhatsApp: " + (d.whatsapp || ""),
    "Website: " + (d.site || ""),
    "",
    "Role: " + (d.role || ""),
    "Monthly Meta spend: " + (d.spend || ""),
    "Primary objective: " + (d.objective || d.bottleneck || ""),
    "Support needed: " + (d.support || ""),
    "",
    "They were sent to your calendar next. If they booked, Calendly will email you separately.",
  ];
  MailApp.sendEmail({
    to: NOTIFY_EMAIL,
    replyTo: d.email,
    subject: "New call request: " + (d.brand || d.name || "website lead") + (d.spend ? " (" + d.spend + ")" : ""),
    body: lines.join("\n"),
  });
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
