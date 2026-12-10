// Booking backend for Nixon the Barber.
// Paste into the "Nixon the Barber bookings" sheet: Extensions > Apps Script.
// Script property NOTIFY_EMAIL (Project Settings > Script properties) gets an email per booking.
//
// GET  ?date=YYYY-MM-DD           -> { ok, date, booked: ["12:00 PM", ...] }
// POST name, date, time, website  -> { ok: true } or { ok: false, error: "taken" | ... }
//
// To free a slot, set that row's Status to "Cancelled".

const SHEET_NAME = 'Bookings';
const OPEN_DAYS = [2, 3, 4, 5, 6];   // 0 = Sunday ... 6 = Saturday; keep in step with index.html
const FIRST_SLOT = '09:00';
const LAST_SLOT = '18:30';
const SLOT_MINUTES = 30;

// Sheet columns (1-based), matching the header row:
// Received, Name, Phone, Email, Service, Date, Time, Notes, Status
const COL = { DATE: 6, TIME: 7, STATUS: 9 };

function slotLabels() {
  const toMin = t => { const p = t.split(':'); return Number(p[0]) * 60 + Number(p[1]); };
  const out = [];
  for (let t = toMin(FIRST_SLOT); t <= toMin(LAST_SLOT); t += SLOT_MINUTES) {
    const h = Math.floor(t / 60), m = t % 60;
    out.push((h % 12 || 12) + ':' + (m < 10 ? '0' : '') + m + ' ' + (h < 12 ? 'AM' : 'PM'));
  }
  return out;
}

function sanitizeCell(value) {
  const str = String(value || '').trim();
  return /^[=+\-@]/.test(str) ? "'" + str : str;
}

function jsonResponse(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function getSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  return ss.getSheetByName(SHEET_NAME) || ss.getSheets()[0];
}

// Sheets may turn "2026-12-12" or "12:00 PM" into date values; read either form back as text.
function cellText(value, pattern) {
  if (value instanceof Date) {
    return Utilities.formatDate(value, SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone(), pattern);
  }
  return String(value).trim();
}

function bookedTimes(sheet, date) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  const rows = sheet.getRange(2, 1, lastRow - 1, COL.STATUS).getValues();
  const booked = [];
  rows.forEach(r => {
    const status = String(r[COL.STATUS - 1]).trim().toLowerCase();
    if (status === 'cancelled' || status === 'canceled') return;
    if (cellText(r[COL.DATE - 1], 'yyyy-MM-dd') !== date) return;
    booked.push(cellText(r[COL.TIME - 1], 'h:mm a'));
  });
  return booked;
}

function validDate(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const p = date.split('-').map(Number);
  const d = new Date(p[0], p[1] - 1, p[2]);
  if (d.getFullYear() !== p[0] || d.getMonth() !== p[1] - 1 || d.getDate() !== p[2]) return false;
  const today = Utilities.formatDate(new Date(), SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone(), 'yyyy-MM-dd');
  return date >= today && OPEN_DAYS.indexOf(d.getDay()) !== -1;
}

function doGet(e) {
  const date = String((e && e.parameter && e.parameter.date) || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return jsonResponse({ ok: false, error: 'bad date' });
  }
  return jsonResponse({ ok: true, date: date, booked: bookedTimes(getSheet(), date) });
}

function doPost(e) {
  const params = (e && e.parameter) ? e.parameter : {};

  // Drop spam: the hidden "website" field is only filled in by bots
  if (params.website && String(params.website).trim() !== '') {
    return jsonResponse({ ok: true });
  }

  const name = String(params.name || '').trim().slice(0, 80);
  const date = String(params.date || '').trim();
  const time = String(params.time || '').trim();

  if (!name || !date || !time) return jsonResponse({ ok: false, error: 'missing fields' });
  if (!validDate(date)) return jsonResponse({ ok: false, error: 'bad date' });
  if (slotLabels().indexOf(time) === -1) return jsonResponse({ ok: false, error: 'bad time' });

  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    const sheet = getSheet();

    // Checked inside the lock, so two people can't take the same slot
    if (bookedTimes(sheet, date).indexOf(time) !== -1) {
      return jsonResponse({ ok: false, error: 'taken' });
    }

    // Date and time go in with a leading ' so Sheets keeps them as plain text
    sheet.appendRow([new Date(), sanitizeCell(name), '', '', '', "'" + date, "'" + time, '', 'Booked']);
    SpreadsheetApp.flush();

    const notifyEmail = PropertiesService.getScriptProperties().getProperty('NOTIFY_EMAIL');
    if (notifyEmail && notifyEmail.trim() !== '') {
      MailApp.sendEmail(
        notifyEmail.trim(),
        'New booking: ' + name + ', ' + date + ' at ' + time,
        ['New booking for Nixon the Barber:', '', 'Name: ' + name, 'Day: ' + date, 'Time: ' + time].join('\n')
      );
    }

    return jsonResponse({ ok: true });
  } catch (err) {
    return jsonResponse({ ok: false, error: 'server error' });
  } finally {
    lock.releaseLock();
  }
}
