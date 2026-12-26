const BOT_TOKEN = "BOT_TOKEN";
const CHAT_ID = "CHAT_ID";
const TARGET_SHEET_NAME = "MY_SHEET";

function onSheetChange(e) {
  const sheet = e.source.getActiveSheet();
  if (sheet.getName() !== TARGET_SHEET_NAME) return;

  const lastRow = sheet.getLastRow();
  // Read values from columns A to C on the newest row
  const rowData = sheet.getRange(lastRow, 1, 1, 6).getValues()[0];

  // Prevent firing on empty rows
  if (!rowData[0]) return;

  const message = `📢 *New Case*\n• *ID:* ${rowData[0]}\n• *slug:* ${rowData[1]}\n• *Type:* ${rowData[2]}\n• *status:* ${rowData[3]} \n• *title* ${rowData[4]} \n• *subject*} ${rowData[5]}`;

  sendTelegramMessage(message);
}

function sendTelegramMessage(text) {
  const url = `https://telegram.org/bot${BOT_TOKEN}/sendMessage`;
  const payload = {
    chat_id: CHAT_ID,
    text: text,
    parse_mode: "Markdown",
  };

  UrlFetchApp.fetch(url, {
    method: "post",
    contentType: "application/json",
    payload: JSON.stringify(payload),
  });
}
