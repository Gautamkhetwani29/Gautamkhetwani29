// Google Apps Script: receives portfolio-download gate submissions and logs
// them to this Sheet. Paste this whole file into Extensions > Apps Script
// for the target Google Sheet, replacing the old code, then publish it as
// a NEW VERSION of the existing deployment (Deploy > Manage deployments >
// edit > Version: New version) so the web address the site uses stays the
// same. Use a separate Sheet from the booking one so the two lead sources
// stay distinct.

function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) || "{}";
    if (raw.length > 5000) return ok_(); // nothing real is this large
    var data = JSON.parse(raw);

    // Bot trap: a hidden field people never see. Pretend it worked.
    if (data.company_fax) return ok_();
    if (overLimit_()) return ok_();

    var email = String(data.email || "").trim();
    if (!String(data.name || "").trim() || !EMAIL_RE.test(email)) return ok_();

    var lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      SpreadsheetApp.getActiveSpreadsheet().getActiveSheet().appendRow([
        new Date(),
        safe_(data.name),
        safe_(email),
        safe_(data.phone),      // optional on the site, may be empty
        safe_(data.profession),
      ]);
    } finally {
      lock.releaseLock();
    }
    return ok_();
  } catch (err) {
    console.error("doPost failed: " + err);
    return ok_();
  }
}

var EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/;

// Text that starts with = + - or @ would be read as a formula (a phone
// number like "+91 98..." included), so it is stored as plain text.
// Long values are cut to 300 characters.
function safe_(value) {
  if (value === undefined || value === null) return "";
  var s = String(value).trim().slice(0, 300);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

// At most 20 submissions in any 10 minutes, across everyone.
function overLimit_() {
  var cache = CacheService.getScriptCache();
  var key = "rate_" + Math.floor(Date.now() / 600000);
  var n = Number(cache.get(key) || 0) + 1;
  cache.put(key, String(n), 900);
  return n > 20;
}

function ok_() {
  return ContentService.createTextOutput(JSON.stringify({ result: "success" })).setMimeType(
    ContentService.MimeType.JSON
  );
}
