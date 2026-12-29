/**
 * Tarot Desk backend. Lets the phone app read and write the Tarot Desk sheet without a
 * Google sign-in: the app sends a secret key, and this script works on the sheet as you.
 *
 * One-time setup: open the sheet, Extensions > Apps Script, paste this file over Code.gs and
 * save. Run setup() once and copy the key from the execution log. Then Deploy > New deployment
 * > Web app, Execute as: Me, Who has access: Anyone. Paste the Web app URL and the key into
 * the app's Connection screen. To change the key later, run setup() again.
 *
 * The sheet's ID and the key stay in this script's own properties, never in the repo.
 */
const TABS = {
  Readings: ['ID', 'Date', 'Time', 'Spread', 'Cards', 'Layout', 'Thoughts', 'Later notes', 'Source', 'App ref', 'Added'],
  Cards: ['ID', 'Reading', 'Place', 'Meaning', 'Card', 'Reversed', 'Clarifying'],
  Spreads: ['ID', 'Name', 'Cards', 'Meanings', 'Layout', 'Status'],
  Nicknames: ['Nickname', 'Card', 'Added'],
};

function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(TABS).forEach(name => {
    const sh = ss.getSheetByName(name) || ss.insertSheet(name);
    if (!sh.getLastRow()) sh.getRange(1, 1, 1, TABS[name].length).setValues([TABS[name]]).setFontWeight('bold');
  });
  const key = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '').slice(0, 8);
  PropertiesService.getScriptProperties().setProperties({ KEY: key, SHEET: ss.getId() });
  Logger.log('Your app key (paste it into Tarot Desk): ' + key);
}

function doGet() {
  return ContentService.createTextOutput('Tarot Desk backend is running.');
}

function doPost(e) {
  let req;
  try { req = JSON.parse(e.postData.contents); } catch (x) { return out({ error: 'bad request' }); }
  const props = PropertiesService.getScriptProperties().getProperties();
  if (!props.KEY || req.key !== props.KEY) return out({ error: 'bad key' });
  try {
    const ss = SpreadsheetApp.openById(props.SHEET);
    if (req.a === 'get') {
      return out({ valueRanges: req.ranges.map(r => ({ range: r, values: trim(ss.getRange(r).getDisplayValues()) })) });
    }
    if (req.a === 'put') {
      const lock = LockService.getScriptLock();
      lock.waitLock(20000);
      try {
        // Check every row first, so a row that moved since the app last read is never overwritten.
        if (!req.data.every(d => fits(ss, d))) return out({ error: 'stale' });
        req.data.forEach(d => write(ss, d.tab, d.row, d.values));
        SpreadsheetApp.flush();
        return out({ ok: true });
      } finally { lock.releaseLock(); }
    }
    return out({ error: 'unknown action' });
  } catch (x) {
    return out({ error: String((x && x.message) || x) });
  }
}

// True when the rows still hold the IDs the app expects ('' for a row it believes is empty).
function fits(ss, d) {
  const sh = ss.getSheetByName(d.tab);
  if (!sh || !TABS[d.tab] || d.row < 2) throw new Error('No tab or row to write: ' + d.tab + ' ' + d.row);
  const n = Math.min(d.values.length, sh.getMaxRows() - d.row + 1);
  if (n < 1) return true;
  return sh.getRange(d.row, 1, n, 1).getDisplayValues().every((r, i) => r[0] === (d.was[i] || ''));
}

// Writes whole rows from column A, adding rows to the tab when it is full.
function write(ss, tab, row, values) {
  const sh = ss.getSheetByName(tab);
  const last = row + values.length - 1, max = sh.getMaxRows();
  if (last > max) sh.insertRowsAfter(max, last - max + 200);
  sh.getRange(row, 1, values.length, values[0].length).setValues(values);
}

// Drops empty rows at the end and empty cells at the end of each row.
function trim(rows) {
  const outRows = rows.map(r => { const x = r.slice(); while (x.length && x[x.length - 1] === '') x.pop(); return x; });
  while (outRows.length && !outRows[outRows.length - 1].length) outRows.pop();
  return outRows;
}

function out(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
