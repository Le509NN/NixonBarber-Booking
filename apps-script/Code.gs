// Booking form receiver for Nixon the Barber.
// Paste into the "Nixon the Barber bookings" sheet: Extensions > Apps Script.
// Needs a script property NOTIFY_EMAIL (Project Settings > Script properties).

function sanitizeCell(value) {
  const str = String(value || '').trim();
  if (/^[=+\-@]/.test(str)) {
    return "'" + str;
  }
  return str;
}

function jsonResponse(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  const params = (e && e.parameter) ? e.parameter : {};

  // Drop spam submissions if the honeypot field is filled
  if (params.website && String(params.website).trim() !== '') {
    return jsonResponse({ ok: true });
  }

  const name = String(params.name || '').trim();
  const phone = String(params.phone || '').trim();
  const email = String(params.email || '').trim();
  const service = String(params.service || '').trim();
  const date = String(params.date || '').trim();
  const time = String(params.time || '').trim();
  const notes = String(params.notes || '').trim();

  if (!name || !phone || !service || !date || !time) {
    return jsonResponse({ ok: false, error: 'Missing required fields' });
  }

  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName('Bookings') || ss.getSheets()[0];

    sheet.appendRow([
      new Date(),
      sanitizeCell(name),
      sanitizeCell(phone),
      sanitizeCell(email),
      sanitizeCell(service),
      sanitizeCell(date),
      sanitizeCell(time),
      sanitizeCell(notes),
      'New'
    ]);

    const notifyEmail = PropertiesService.getScriptProperties().getProperty('NOTIFY_EMAIL');
    if (notifyEmail && notifyEmail.trim() !== '') {
      const subject = 'New Booking Request: ' + name + ' (' + service + ')';
      const bodyLines = [
        'New appointment request received for Nixon the Barber:',
        '',
        'Name: ' + name,
        'Phone: ' + phone,
        'Email: ' + (email || 'Not provided'),
        'Service: ' + service,
        'Preferred Date: ' + date,
        'Preferred Time: ' + time,
        'Notes: ' + (notes || 'None'),
        'Status: New'
      ];

      const mailOptions = {};
      if (email) {
        mailOptions.replyTo = email;
      }

      MailApp.sendEmail(notifyEmail.trim(), subject, bodyLines.join('\n'), mailOptions);
    }

    return jsonResponse({ ok: true });
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message });
  } finally {
    lock.releaseLock();
  }
}
