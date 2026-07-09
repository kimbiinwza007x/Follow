// ไฟล์นี้คือ "สะพาน" เชื่อมต่อระหว่างเว็บกับ Google Sheets จริง
// ทุกฟังก์ชันในไฟล์นี้ทำงานฝั่ง server เท่านั้น (ไม่ถูกส่งไปรันที่เบราว์เซอร์ผู้ใช้)
// เพราะต้องใช้ไฟล์ credential ลับ (service-account.json) ซึ่งไม่ควรหลุดไปฝั่ง client

import path from 'path';
import { google, sheets_v4 } from 'googleapis';
import { HEADERS, Task, TaskInput } from './types';

export { HEADERS } from './types';
export type { Header, Task, TaskInput } from './types';

const SPREADSHEET_ID = process.env.SPREADSHEET_ID;
const KEY_FILE = process.env.GOOGLE_SERVICE_ACCOUNT_KEY_FILE || 'service-account.json';

// ถ้ามีแถวว่างติดกันเยอะขนาดนี้ (5 แถวขึ้นไป) ให้ถือว่า "ข้อมูลจริงจบแล้ว"
// บางชีตมีแถวเปล่าที่ตั้งฟอร์แมตไว้ล่วงหน้าเป็นพันแถว ถ้าไม่เช็คแบบนี้
// ฟังก์ชัน append ของ Google เองจะข้ามแถวเปล่าพวกนั้นไปเขียนข้อมูลใหม่ไกลเกินจริง
const GAP_THRESHOLD = 5;

// เก็บ client/ข้อมูลชีตที่เคยดึงมาแล้วไว้ในหน่วยความจำ (cache)
// จะได้ไม่ต้อง authenticate หรือถามชื่อชีตซ้ำทุกครั้งที่มีคน request เข้ามา
let sheetsClient: sheets_v4.Sheets | null = null;
let cachedSheetName: string | null = null;
let cachedSheetId: number | null = null;

// สร้าง (หรือคืนค่าที่เคยสร้างไว้) ตัวเชื่อมต่อ Google Sheets API
function getClient(): sheets_v4.Sheets {
  if (sheetsClient) return sheetsClient;

  // เว็บที่ deploy แบบ serverless (Netlify, Vercel ฯลฯ) จะไม่มีไฟล์ service-account.json
  // ติดไปด้วย (เพราะไฟล์นี้ถูก .gitignore ไว้ไม่ให้หลุดขึ้น git)
  // เลยต้องรองรับอีกทาง คือรับ credential เป็นค่าตัวแปรแวดล้อมแทน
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

// หาชื่อ sheet (แท็บ) และเลข sheetId ของแท็บแรกในไฟล์ Google Sheet
// จำเป็นต้องรู้ "ชื่อแท็บ" ก่อนถึงจะอ้างอิง range (เช่น "7/2026!A2:J") ได้ถูกต้อง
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

// ดึงรายการงานทั้งหมดจากชีต (ตั้งแต่แถว 2 เป็นต้นไป เพราะแถว 1 คือหัวตาราง)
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
      // rowIndex = เลขแถวจริงในชีต (แถวแรกของข้อมูลคือแถวที่ 2)
      const task = { rowIndex: i + 2 } as Task;
      HEADERS.forEach((h, idx) => {
        task[h] = row[idx] || '';
      });
      return task;
    })
    // ตัดแถวที่ว่างเปล่าล้วนๆ ทิ้ง (เช่น แถวที่เคยถูก "ลบ" ไว้ หรือแถวบัฟเฟอร์เปล่าท้ายชีต)
    // ไม่งั้นหน้าเว็บจะโชว์แถวว่างๆ ปนอยู่ในตาราง
    .filter((task) => HEADERS.some((h) => task[h]));
}

// เช็คว่าแถวนี้ว่างเปล่าทั้งแถวหรือไม่ (ทุกคอลัมน์ไม่มีค่า)
function isBlankRow(row: string[] | undefined): boolean {
  return !row || row.length === 0 || row.every((c) => !c);
}

// หาว่า "ควรเพิ่มงานใหม่ที่แถวไหน" โดยไล่จากบนลงล่าง
// เจอข้อมูลจริงเรื่อยๆ ก็จำแถวล่าสุดไว้ (lastActiveRow) แต่พอเจอแถวว่างติดกันเกิน
// GAP_THRESHOLD แถว ให้หยุดไล่ทันที ถือว่านั่นคือ "จุดจบของข้อมูลจริง" แล้ว
// (ถ้าไม่ทำแบบนี้ Google Sheets API เองจะไล่จนสุดชีต แล้วไปเพิ่มข้อมูลใหม่
// หลังบัฟเฟอร์แถวว่างเป็นพันแถว ทำให้งานที่เพิ่มดูเหมือนหายไป)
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

// เพิ่มงานใหม่ 1 รายการ โดยแทรกแถวใหม่ต่อจากแถวข้อมูลจริงแถวสุดท้าย
// (ไม่ใช่ต่อท้ายสุดของทั้งชีต) แล้วค่อยใส่ข้อมูลลงแถวที่แทรกนั้น
export async function appendTask(data: TaskInput): Promise<void> {
  const sheets = getClient();
  const { name: sheetName, id: sheetId } = await getSheetInfo();
  const insertRow = await findInsertionRow(sheets, sheetName);
  const values = [HEADERS.map((h) => data[h] || '')];

  // ขั้นที่ 1: แทรกแถวว่างใหม่ 1 แถว ณ ตำแหน่งที่คำนวณได้ (ดันแถวเดิมที่เหลือลงไป)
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

  // ขั้นที่ 2: ใส่ข้อมูลงานใหม่ลงในแถวที่เพิ่งแทรกไป
  await sheets.spreadsheets.values.update({
    spreadsheetId: SPREADSHEET_ID,
    range: `${sheetName}!A${insertRow}:J${insertRow}`,
    valueInputOption: 'USER_ENTERED',
    requestBody: { values },
  });
}

// แก้ไขงานที่มีอยู่แล้ว โดยเขียนทับค่าทั้งแถวของ rowIndex ที่ระบุ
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

// "ลบ" งาน — จริงๆ คือล้างค่าทุกคอลัมน์ในแถวนั้นให้ว่างเปล่า ไม่ได้ลบแถวออกจากชีต
// เลือกทำแบบนี้เพื่อไม่ให้เลขแถว (rowIndex) ของงานอื่นที่อยู่ด้านล่างเลื่อนเปลี่ยนไป
export async function clearTask(rowIndex: number): Promise<void> {
  const sheets = getClient();
  const { name: sheetName } = await getSheetInfo();
  await sheets.spreadsheets.values.clear({
    spreadsheetId: SPREADSHEET_ID,
    range: `${sheetName}!A${rowIndex}:J${rowIndex}`,
  });
}
