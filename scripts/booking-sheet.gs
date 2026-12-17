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

const SHEET_NAME = "Sheet2";

// Meta Conversions API. The access token is NOT stored in this file: add it
// under Project Settings > Script properties as META_CAPI_TOKEN. While
// testing, also add META_TEST_CODE (the code from the dataset's Test events
// tab) and delete it when you go live. Without the token, this part is
// skipped and leads are still logged as before.
const META_PIXEL_ID = "2801493300305449";
const META_GRAPH_VERSION = "v24.0"; // bump if Meta retires it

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
    const raw = (e && e.postData && e.postData.contents) || "{}";
    if (raw.length > 10000) return json_({ ok: true }); // nothing real is this large
    const data = JSON.parse(raw);

    // Bot trap: a hidden field people never see. Pretend it worked.
    if (data.company_fax) return json_({ ok: true });
    // A burst of submissions is a script hammering the address, not people.
    if (overLimit_()) return json_({ ok: true });

    // Booking confirmation: forward to Meta only. No sheet row, no email.
    if (data.capiOnly) {
      if (data.capi && data.capi.event_name === "Schedule") sendMetaEvent_(data);
      return json_({ ok: true });
    }

    // A lead needs at least a name and a plausible email address.
    if (!String(data.name || "").trim() || !EMAIL_RE.test(String(data.email || "").trim())) {
      return json_({ ok: true });
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(SHEET_NAME) || ss.getSheets()[0];
    const headers = ensureHeaders_(sheet);

    const byName = {};
    COLUMNS.forEach(([name, pick]) => { byName[name] = pick; });
    const row = headers.map((h) => (byName[h] ? safe_(byName[h](data)) : ""));
    sheet.appendRow(row);

    if (NOTIFY_EMAIL) notify_(data);
    // After the row is saved, so a Meta hiccup can never lose a lead.
    if (data.capi && data.capi.event_name === "Lead") sendMetaEvent_(data);
    return json_({ ok: true });
  } catch (err) {
    console.error("doPost failed: " + err); // details stay in the log, not the reply
    return json_({ ok: false });
  } finally {
    lock.releaseLock();
  }
}

const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/;

// At most 15 submissions in any 10 minutes, across everyone. Real leads
// arrive a few a day; anything faster is automated.
function overLimit_() {
  const cache = CacheService.getScriptCache();
  const key = "rate_" + Math.floor(Date.now() / 600000);
  const n = Number(cache.get(key) || 0) + 1;
  cache.put(key, String(n), 900);
  return n > 15;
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
    replyTo: EMAIL_RE.test(String(d.email || "")) ? d.email : NOTIFY_EMAIL,
    subject: "New call request: " + (d.brand || d.name || "website lead") + (d.spend ? " (" + d.spend + ")" : ""),
    body: lines.join("\n"),
  });
}

// Sends one event to Meta's Conversions API. Contact details are normalised
// and SHA-256 hashed here, as Meta requires. Never throws: any failure is
// logged and the lead flow carries on.
function sendMetaEvent_(d) {
  try {
    const c = d.capi;
    if (!c || !c.event_name || !c.event_id) return;
    const props = PropertiesService.getScriptProperties();
    const token = props.getProperty("META_CAPI_TOKEN");
    if (!token) { console.log("Meta CAPI: META_CAPI_TOKEN is not set, skipping"); return; }

    const user = {};
    const email = String(d.email || "").trim().toLowerCase();
    if (email) user.em = [sha256_(email)];
    const phone = String(d.whatsapp || "").replace(/\D/g, "");
    if (phone) user.ph = [sha256_(phone)];
    const parts = String(d.name || "").trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (parts[0]) user.fn = [sha256_(parts[0])];
    if (parts.length > 1) user.ln = [sha256_(parts[parts.length - 1])];
    if (c.fbp) user.fbp = String(c.fbp).slice(0, 200);
    if (c.fbc) user.fbc = String(c.fbc).slice(0, 500);
    if (c.user_agent) user.client_user_agent = String(c.user_agent).slice(0, 500);

    // Only the two events the site actually sends, only from the live
    // site, and only with a recent timestamp. Anything else is someone
    // trying to put fake conversions into the dataset.
    if (["Lead", "Schedule"].indexOf(c.event_name) === -1) return;
    const sourceUrl = String(c.event_source_url || "");
    if (!/^https:\/\/(www\.)?gautamkhetwani\.com\//.test(sourceUrl)) return;
    const now = Math.floor(Date.now() / 1000);
    let eventTime = Number(c.event_time) || now;
    if (eventTime > now + 60 || eventTime < now - 86400) eventTime = now;

    const event = {
      event_name: String(c.event_name),
      event_time: eventTime,
      event_id: String(c.event_id).slice(0, 100),
      event_source_url: sourceUrl,
      action_source: "website",
      user_data: user,
      custom_data: { content_name: c.event_name === "Lead" ? "Strategy call form" : "Strategy call" },
    };
    const body = { data: [event] };
    const testCode = props.getProperty("META_TEST_CODE");
    if (testCode) body.test_event_code = testCode;

    const res = UrlFetchApp.fetch(
      "https://graph.facebook.com/" + META_GRAPH_VERSION + "/" + META_PIXEL_ID + "/events?access_token=" + encodeURIComponent(token),
      { method: "post", contentType: "application/json", payload: JSON.stringify(body), muteHttpExceptions: true }
    );
    // Meta's reply never contains the token, so it is safe to log.
    console.log("Meta CAPI " + c.event_name + " -> HTTP " + res.getResponseCode() + ": " + res.getContentText());
    if (res.getResponseCode() >= 300) console.error("Meta CAPI " + res.getResponseCode() + ": " + res.getContentText());
  } catch (err) {
    console.error("Meta CAPI failed: " + err);
  }
}

// Checks the Meta connection without touching the website: pick this in the
// function menu, click Run, and read Meta's reply in the Execution log below.
// It sends one test event (it shows in Test events if META_TEST_CODE is set).
function testMetaConnection() {
  sendMetaEvent_({
    name: "Claude Test",
    email: "connection.test@example.com",
    whatsapp: "+91 9000000000",
    capi: {
      event_name: "Lead",
      event_id: "connection-test-" + Date.now(),
      event_time: Math.floor(Date.now() / 1000),
      event_source_url: "https://gautamkhetwani.com/",
      user_agent: "Mozilla/5.0",
    },
  });
}

function sha256_(text) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, text, Utilities.Charset.UTF_8)
    .map((b) => ("0" + (b < 0 ? b + 256 : b).toString(16)).slice(-2))
    .join("");
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
