var ALLOWED_ORIGIN = "https://touch-base-tool.pages.dev";
var FALLBACK_RECIPIENT = "daz8000@gmail.com";
var FROM_ADDRESS = "Touch Base Tool <noreply@rinceworks.com>";

// Only these people can receive a report. Keep in step with the Cloudflare Access policy.
// Lower case only.
var ALLOWED_RECIPIENTS = [
  "bmiddlemore@witron.co.uk",
  "lbond@witron.co.uk",
  "ndavis@witron.co.uk",
  "daz8000@gmail.com"
];

var MODES = ["informal", "formal", "rtw"];
var MAX_BODY_CHARS = 100000;

// Letterhead pictures (JPEG, base64) taken from the company Return to Work form.
var HDR_B64 = [
__HDR__
].join('');
var FTR_B64 = [
__FTR__
].join('');

var corsHeaders = {
  "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type"
};

var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'];

var REPORT_CSS = [
  '@page{size:A4;margin:0}',
  'body{margin:0;font-family:Arial,Helvetica,sans-serif;font-size:10.5pt;color:#000;}',
  'table.page{width:100%;border-collapse:collapse;}',
  'table.page>thead>tr>td,table.page>tfoot>tr>td{padding:0;border:none;}',
  'img.band{display:block;width:100%;}',
  'td.body{padding:2mm 18mm;vertical-align:top;}',
  'h1{text-align:center;font-size:15pt;margin:4mm 0 3mm;}',
  'h2{font-size:13pt;margin:4mm 0 2mm;page-break-after:avoid;break-after:avoid;}',
  'ul.intro{margin:0 0 3mm 0;padding-left:6mm;text-align:justify;}',
  'ul.intro li{margin-bottom:2mm;}',
  'p.lead{margin:0 0 4mm 0;}',
  'table.grid{width:100%;border-collapse:collapse;margin-bottom:4mm;}',
  'table.grid td{border:1px solid #000;padding:1.6mm 3mm;vertical-align:top;}',
  'table.grid tr{page-break-inside:avoid;}',
  'td.lbl{width:46%;}',
  'table.yn{table-layout:fixed;}',
  'table.yn td.lbl{width:auto;}',
  'td.tick{width:15mm;text-align:center;font-weight:bold;}',
  'td.tickhead{width:15mm;text-align:center;font-size:9pt;}',
  'td.span{font-size:9.5pt;}',
  'table.box{page-break-inside:avoid;}',
  '.q{margin-bottom:2mm;}',
  '.a{min-height:19mm;}',
  'p.stmt{font-weight:bold;margin:2mm 0 4mm 0;}',
  'td.sig{height:10mm;}',
  'p.note{font-size:9.5pt;margin:4mm 0;}',
  '.due{margin:4mm 0;padding:3mm;border:1px solid #000;font-weight:bold;}'
].join('');

function jsonResponse(obj, status) {
  return new Response(JSON.stringify(obj), {
    status: status,
    headers: Object.assign({ "Content-Type": "application/json" }, corsHeaders)
  });
}

function escapeHtml(value) {
  var str = (value === undefined || value === null) ? '' : String(value);
  return str
    .split('&').join('&amp;')
    .split('<').join('&lt;')
    .split('>').join('&gt;');
}

function nl2br(value) {
  return escapeHtml(value).split('\n').join('<br>');
}

function formatDate(d) {
  return d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear();
}

// Turns "2026-12-08" into "8 December 2026". Returns '' if it is not a valid date.
function formatIsoDate(iso) {
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
  if (!m) { return ''; }
  var month = parseInt(m[2], 10);
  if (month < 1 || month > 12) { return ''; }
  return parseInt(m[3], 10) + ' ' + MONTHS[month - 1] + ' ' + m[1];
}

function modeLabelFor(mode) {
  if (mode === 'formal') { return 'Formal review'; }
  if (mode === 'rtw') { return 'Return to work'; }
  return 'Informal chat';
}

function getActionPointsText(data) {
  var actionPointsText = '';
  if (typeof data.actionPoints === 'string') {
    actionPointsText = data.actionPoints;
  } else if (data.actionPoints) {
    var labels = { specific: 'Specific', measurable: 'Measurable', achievable: 'Achievable', relevant: 'Relevant', timeBound: 'Time-bound' };
    var keys = Object.keys(data.actionPoints);
    for (var i = 0; i < keys.length; i++) {
      var key = keys[i];
      actionPointsText += (labels[key] || key) + ': ' + data.actionPoints[key] + '\n';
    }
  }
  return actionPointsText;
}

// The questions on the return to work form, in order. key = field name in the payload.
var RTW_QUESTIONS = [
  { key: 'qProcedure', text: 'Has the Employee followed the correct absence reporting procedure' },
  { key: 'qSelfCert', text: 'Has a Self-Certification Form been completed' },
  { key: 'qDoctor', text: 'Has Employee consulted their doctor or attended hospital' },
  { key: 'qInjury', text: 'Is absence due to an injury at work' },
  { key: 'qAccidentForm', text: 'If the accident was at work, has an accident form been completed' },
  { key: 'qMedication', text: 'Is the employee on any medication that could impair their ability to carry out their normal duties' }
];

var MEDICATION_NOTE = 'Where medication has been prescribed that could impair ability to carry out their normal duties, please advise them to request a medication advice form from HR Department, UK';

function buildEmailBody(data, nextDueText) {
  var lines = [];
  var i;

  if (data.mode === 'rtw') {
    lines.push('Return to Work Interview - Confidential');
    lines.push('');
    lines.push('Manager: ' + data.manager);
    lines.push('Employee: ' + data.technician);
    lines.push('Employee staff number: ' + data.staffNumber);
    lines.push('First day of absence: ' + formatIsoDate(data.firstDay));
    lines.push('Last day of absence: ' + formatIsoDate(data.lastDay));
    lines.push('Length of absence in shifts: ' + data.shiftsLength);
    lines.push('If part shift, number of hours worked: ' + data.partShiftHours);
    lines.push('Return to work date: ' + formatIsoDate(data.returnDate));
    lines.push('Date of return to work interview: ' + formatIsoDate(data.interviewDate));
    lines.push('Reason for absence: ' + data.reason);
    lines.push('');
    for (i = 0; i < RTW_QUESTIONS.length; i++) {
      lines.push(RTW_QUESTIONS[i].text + ': ' + (data[RTW_QUESTIONS[i].key] || '-'));
    }
    lines.push('Fit note required (absences longer than 7 days): ' + (data.fitNoteRequired || '-'));
    lines.push('');
    lines.push('Support required, ongoing issues, adjustments:');
    lines.push(data.support);
    lines.push('');
    lines.push('Summary of key points discussed:');
    lines.push(data.summary);
    lines.push('');
    lines.push('Sickness record discussed / trigger points:');
    lines.push(data.sicknessRecord);
    lines.push('');
    lines.push('Agreed actions and date for review:');
    lines.push(data.actions);
    lines.push('');
    lines.push('Full form attached as PDF. Print it, have both of you sign it, then send it with the Self-Certification form to the HR Department, UK. It contains personal data - file it securely.');
    return lines.join('\n');
  }

  lines.push('Touch Base report - ' + modeLabelFor(data.mode));
  lines.push('');
  lines.push('Manager: ' + data.manager);
  lines.push('Technician: ' + data.technician);
  lines.push('Shift: ' + data.shift);
  lines.push('Position: ' + data.position);
  lines.push('');
  lines.push('Previous 1-1 summary:');
  lines.push(data.previousSummary);
  lines.push('');
  lines.push('Current concerns, goals, achievements:');
  lines.push(data.concerns);
  lines.push('');
  lines.push('Action points:');
  lines.push(getActionPointsText(data));
  lines.push('');
  lines.push('Closing comments / any other business:');
  lines.push(data.closingComments);
  lines.push('');
  lines.push("Manager's comments:");
  lines.push(data.managerComments);

  if (nextDueText) {
    lines.push('');
    lines.push('Next 1-1 due by: ' + nextDueText);
  }

  lines.push('');
  lines.push('Full report attached as PDF.');

  return lines.join('\n');
}

// ---- report layout pieces (follow the company Return to Work form) ----

function infoRow(label, value) {
  return '<tr><td class="lbl">' + escapeHtml(label) + '</td><td>' + nl2br(value) + '</td></tr>';
}

function infoTable(rowsHtml) {
  return '<table class="grid">' + rowsHtml + '</table>';
}

function yesNoRow(text, answer) {
  return '<tr><td class="lbl">' + escapeHtml(text) + '</td>' +
    '<td class="tick">' + (answer === 'Yes' ? 'X' : '') + '</td>' +
    '<td class="tick">' + (answer === 'No' ? 'X' : '') + '</td></tr>';
}

function boxTable(question, answer) {
  return '<table class="grid box"><tr><td><div class="q">' + escapeHtml(question) + '</div><div class="a">' + nl2br(answer) + '</div></td></tr></table>';
}

function wrapPage(titleText, inner) {
  var p = [];
  p.push('<!DOCTYPE html><html><head><meta charset="UTF-8"><style>' + REPORT_CSS + '</style></head><body>');
  p.push('<table class="page">');
  p.push('<thead><tr><td><img class="band" src="data:image/jpeg;base64,' + HDR_B64 + '"></td></tr></thead>');
  p.push('<tfoot><tr><td><img class="band" src="data:image/jpeg;base64,' + FTR_B64 + '"></td></tr></tfoot>');
  p.push('<tbody><tr><td class="body">');
  p.push('<h1>' + escapeHtml(titleText) + '</h1>');
  p.push(inner);
  p.push('</td></tr></tbody></table></body></html>');
  return p.join('');
}

function buildRtwHtml(data) {
  var i;
  var p = [];

  p.push('<h2>Section 1</h2>');
  p.push('<ul class="intro">');
  p.push('<li>Whenever an employee returns to work following sickness absence, their Line Manager will conduct a return-to-work meeting. This meeting should be carried out on the first day of return and, if possible, before an employee commences their duties. Where it is not possible to hold a return-to-work meeting in person, the Line Manager will contact the employee by Teams or telephone.</li>');
  p.push('<li>The purpose of the meeting is to welcome the employee back to work, ensure that they are well enough to be back at work, and ask if there is a need to make any temporary adjustments. This meeting is also an opportunity to discuss levels of absence and any underlying reasons.</li>');
  p.push('</ul>');
  p.push('<p class="lead">This section to be completed by the line manager in discussion with the Employee for <b>every</b> period of absence, and forwarded to the HR Department, UK.</p>');

  p.push(infoTable(
    infoRow('Name of Employee', data.technician) +
    infoRow('Employee Staff Number', data.staffNumber) +
    infoRow('First day of absence', formatIsoDate(data.firstDay)) +
    infoRow('Last day of absence', formatIsoDate(data.lastDay)) +
    infoRow('Length of absence in shifts', data.shiftsLength) +
    infoRow('If part shift, number of hours worked', data.partShiftHours) +
    infoRow('Return to work date', formatIsoDate(data.returnDate)) +
    infoRow('Reason for Absence', data.reason)
  ));

  var yn = '<tr><td class="lbl"></td><td class="tickhead">Yes</td><td class="tickhead">No</td></tr>';
  for (i = 0; i < RTW_QUESTIONS.length; i++) {
    yn += yesNoRow(RTW_QUESTIONS[i].text, data[RTW_QUESTIONS[i].key]);
    if (i === RTW_QUESTIONS.length - 1) {
      yn += '<tr><td colspan="3" class="span">' + escapeHtml(MEDICATION_NOTE) + '</td></tr>';
    }
  }
  p.push('<table class="grid yn">' + yn + '</table>');

  p.push(infoTable(infoRow('Date of Return to Work Interview', formatIsoDate(data.interviewDate))));

  p.push('<h2>Section 2</h2>');
  p.push(boxTable('Is any support required; are there ongoing issues; are any reasonable adjustments required to enable them to attend work; will there be a need for any follow-up treatment or appointments; has medication been prescribed which may affect their ability to work safely:', data.support));
  p.push(boxTable('Summary of the key points discussed (is employee fully recovered and ready to return to work):', data.summary));
  p.push(boxTable("Has the Employee's sickness record been discussed? Have they reached any 'trigger points' (eg short term absence is 3 occasions in a 6-month rolling period or 6 occasions in a 12-month rolling period; long term absence is any period that lasts for 2 continuous weeks or more)", data.sicknessRecord));
  p.push(boxTable('Agreed actions and date for review:', data.actions));

  p.push('<p class="stmt">I understand that this information will be used for the purpose of recording and monitoring sickness and absence</p>');

  p.push('<table class="grid">' +
    '<tr><td>Manager Name: ' + escapeHtml(data.manager) + '</td><td>Employee Name: ' + escapeHtml(data.technician) + '</td></tr>' +
    '<tr><td class="sig">Signature:</td><td class="sig">Signature:</td></tr>' +
    '<tr><td class="sig">Date:</td><td class="sig">Date:</td></tr>' +
    '</table>');

  var fn = data.fitNoteRequired;
  p.push('<p><b>Fit Note required (absences longer than 7 days)?</b> &nbsp; Yes ( ' + (fn === 'Yes' ? 'X' : '&nbsp;&nbsp;') + ' ) &nbsp; No ( ' + (fn === 'No' ? 'X' : '&nbsp;&nbsp;') + ' )</p>');
  p.push('<p class="note">Please ensure the completed form, together with the Self-Certification form is sent to the HR Department, UK promptly to avoid delays in recording sickness, which may affect salary.</p>');

  return wrapPage('Return to Work Interview - Confidential', p.join(''));
}

function buildTouchBaseHtml(data, nextDueText) {
  var p = [];
  var actionText = getActionPointsText(data);

  p.push('<h2>Section 1</h2>');
  var rows =
    infoRow('Name of Manager', data.manager) +
    infoRow('Name of Technician', data.technician) +
    infoRow('Shift', data.shift) +
    infoRow('Position', data.position);
  if (data.site) { rows += infoRow('Site', data.site); }
  if (data.reference) { rows += infoRow('Reference', data.reference); }
  rows += infoRow('Date of record', formatIsoDate(data.recordDate) || formatDate(new Date()));
  if (nextDueText) { rows += infoRow('Next 1-1 due by', nextDueText); }
  p.push(infoTable(rows));

  p.push('<h2>Section 2</h2>');
  p.push(boxTable('Previous 1-1 summary:', data.previousSummary));
  p.push(boxTable('Current concerns, goals, achievements:', data.concerns));
  p.push(boxTable('Action points:', actionText));
  p.push(boxTable('Closing comments / any other business:', data.closingComments));
  p.push(boxTable("Manager's comments:", data.managerComments));

  var title = 'Touch Base 1-1 Record (' + modeLabelFor(data.mode) + ') - Confidential';
  return wrapPage(title, p.join(''));
}

function buildReportHtml(data, nextDueText) {
  if (data.mode === 'rtw') { return buildRtwHtml(data); }
  return buildTouchBaseHtml(data, nextDueText);
}

function bufferToBase64(buffer) {
  var bytes = new Uint8Array(buffer);
  var chunkSize = 8192;
  var binary = '';
  for (var i = 0; i < bytes.length; i += chunkSize) {
    var chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode.apply(null, chunk);
  }
  return btoa(binary);
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }

    if (request.method !== "POST") {
      return new Response("Send a POST request with form data", {
        status: 405,
        headers: corsHeaders
      });
    }

    var raw = await request.text();
    if (raw.length > MAX_BODY_CHARS) {
      return jsonResponse({ status: "too_large" }, 413);
    }

    var data;
    try {
      data = JSON.parse(raw);
    } catch (parseErr) {
      return jsonResponse({ status: "bad_request" }, 400);
    }
    if (!data || typeof data !== 'object' || MODES.indexOf(data.mode) < 0) {
      return jsonResponse({ status: "bad_request" }, 400);
    }

    // Only send to people on the allow list. No report content is written to the logs.
    var recipient = FALLBACK_RECIPIENT;
    if (data.managerEmail) {
      var wanted = String(data.managerEmail).toLowerCase().trim();
      if (ALLOWED_RECIPIENTS.indexOf(wanted) < 0) {
        return jsonResponse({ status: "recipient_not_allowed" }, 403);
      }
      recipient = wanted;
    }

    var nextDueText = null;
    if (data.mode === 'formal') {
      var dueDate = new Date();
      dueDate.setMonth(dueDate.getMonth() + 6);
      nextDueText = formatDate(dueDate);
    }

    var reportHtml = buildReportHtml(data, nextDueText);

    var pdfResponse = await env.BROWSER.quickAction("pdf", { html: reportHtml });
    var pdfBuffer = await pdfResponse.arrayBuffer();
    var pdfBase64 = bufferToBase64(pdfBuffer);

    var isRtw = (data.mode === 'rtw');
    var subject = isRtw
      ? "Return to work interview - " + (data.technician || "unnamed")
      : "Touch Base report - " + (data.technician || "unnamed") + " (" + data.mode + ")";
    var filename = isRtw ? "return-to-work-interview.pdf" : "touch-base-report.pdf";
    var authHeader = "Bearer " + env.RESEND_API_KEY;

    var emailRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": authHeader,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from: FROM_ADDRESS,
        to: recipient,
        subject: subject,
        text: buildEmailBody(data, nextDueText),
        attachments: [
          {
            filename: filename,
            content: pdfBase64
          }
        ]
      })
    });

    if (!emailRes.ok) {
      console.log("Resend error status:", emailRes.status);
      return jsonResponse({ status: "email_failed" }, 502);
    }

    return jsonResponse({ status: "sent" }, 200);
  }
};
