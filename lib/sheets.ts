import path from 'path';
import { google, sheets_v4 } from 'googleapis';
import { HEADERS, Task, TaskInput } from './types';

export { HEADERS } from './types';
export type { Header, Task, TaskInput } from './types';

const SPREADSHEET_ID = process.env.SPREADSHEET_ID;
const KEY_FILE = process.env.GOOGLE_SERVICE_ACCOUNT_KEY_FILE || 'service-account.json';

// A run of this many consecutive blank rows marks the end of the real
// working data — some sheets have huge pre-formatted blank buffers below
// the actual rows, and Sheets' own append() would otherwise skip past them.
const GAP_THRESHOLD = 5;

let sheetsClient: sheets_v4.Sheets | null = null;
let cachedSheetName: string | null = null;
let cachedSheetId: number | null = null;

function getClient(): sheets_v4.Sheets {
  if (sheetsClient) return sheetsClient;

  // Serverless hosts (Netlify, Vercel, etc.) don't get the gitignored
  // service-account.json file — credentials must come from an env var there.
  const inlineKey = process.env.GOOGLE_SERVICE_ACCOUNT_KEY;
  const auth = inlineKey
    ? new google.auth.GoogleAuth({
        credentials: JSON.parse(inlineKey),
        scopes: ['https://www.googleapis.com/auth/spreadsheets'],
      })
    : new google.auth.GoogleAuth({
        keyFile: path.join(process.cwd(), KEY_FILE),
        scopes: ['https://www.googleapis.com/auth/spreadsheets'],
      });

  sheetsClient = google.sheets({ version: 'v4', auth });
  return sheetsClient;
}

async function getSheetInfo(): Promise<{ name: string; id: number }> {
  if (cachedSheetName && cachedSheetId !== null) {
    return { name: cachedSheetName, id: cachedSheetId };
  }
  const sheets = getClient();
  const meta = await sheets.spreadsheets.get({ spreadsheetId: SPREADSHEET_ID });
  const props = meta.data.sheets![0].properties!;
  cachedSheetName = props.title!;
  cachedSheetId = props.sheetId!;
  return { name: cachedSheetName, id: cachedSheetId };
}

export async function listTasks(): Promise<Task[]> {
  const sheets = getClient();
  const { name: sheetName } = await getSheetInfo();
  const result = await sheets.spreadsheets.values.get({
    spreadsheetId: SPREADSHEET_ID,
    range: `${sheetName}!A2:J`,
  });
  const rows = result.data.values || [];
  return rows
    .map((row, i) => {
      const task = { rowIndex: i + 2 } as Task;
      HEADERS.forEach((h, idx) => {
        task[h] = row[idx] || '';
      });
      return task;
    })
    .filter((task) => HEADERS.some((h) => task[h]));
}

function isBlankRow(row: string[] | undefined): boolean {
  return !row || row.length === 0 || row.every((c) => !c);
}

async function findInsertionRow(sheets: sheets_v4.Sheets, sheetName: string): Promise<number> {
  const result = await sheets.spreadsheets.values.get({
    spreadsheetId: SPREADSHEET_ID,
    range: `${sheetName}!A2:J`,
  });
  const rows = result.data.values || [];
  let blankRun = 0;
  let lastActiveRow = 1;
  for (let i = 0; i < rows.length; i++) {
    const actualRow = i + 2;
    if (isBlankRow(rows[i] as string[] | undefined)) {
      blankRun++;
      if (blankRun >= GAP_THRESHOLD) break;
    } else {
      blankRun = 0;
      lastActiveRow = actualRow;
    }
  }
  return lastActiveRow + 1;
}

export async function appendTask(data: TaskInput): Promise<void> {
  const sheets = getClient();
  const { name: sheetName, id: sheetId } = await getSheetInfo();
  const insertRow = await findInsertionRow(sheets, sheetName);
  const values = [HEADERS.map((h) => data[h] || '')];

  await sheets.spreadsheets.batchUpdate({
    spreadsheetId: SPREADSHEET_ID,
    requestBody: {
      requests: [
        {
          insertDimension: {
            range: {
              sheetId,
              dimension: 'ROWS',
              startIndex: insertRow - 1,
              endIndex: insertRow,
            },
            inheritFromBefore: insertRow > 2,
          },
        },
      ],
    },
  });

  await sheets.spreadsheets.values.update({
    spreadsheetId: SPREADSHEET_ID,
    range: `${sheetName}!A${insertRow}:J${insertRow}`,
    valueInputOption: 'USER_ENTERED',
    requestBody: { values },
  });
}

export async function updateTask(rowIndex: number, data: TaskInput): Promise<void> {
  const sheets = getClient();
  const { name: sheetName } = await getSheetInfo();
  const values = [HEADERS.map((h) => data[h] || '')];
  await sheets.spreadsheets.values.update({
    spreadsheetId: SPREADSHEET_ID,
    range: `${sheetName}!A${rowIndex}:J${rowIndex}`,
    valueInputOption: 'USER_ENTERED',
    requestBody: { values },
  });
}

export async function clearTask(rowIndex: number): Promise<void> {
  const sheets = getClient();
  const { name: sheetName } = await getSheetInfo();
  await sheets.spreadsheets.values.clear({
    spreadsheetId: SPREADSHEET_ID,
    range: `${sheetName}!A${rowIndex}:J${rowIndex}`,
  });
}
