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

// ชื่อแท็บของเดือน/ปี ห่างจากเดือนปัจจุบันตาม offset เช่น "8/2026" (เดือนไม่เติมเลข 0 นำหน้า
// ตรงกับที่ตั้งชื่อแท็บไว้จริง) offset = 0 คือเดือนนี้, -1 คือเดือนที่แล้ว, +1 คือเดือนหน้า
// ทุกเดือนจะมีแท็บแยกกันในไฟล์เดียวกัน (เช่น "7/2026", "8/2026", "9/2026", ...)
function getSheetTitleForOffset(offset: number): string {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  return `${d.getMonth() + 1}/${d.getFullYear()}`;
}

function getCurrentSheetTitle(): string {
  return getSheetTitleForOffset(0);
}

// ดึงรายชื่อแท็บทั้งหมดที่มีอยู่จริงในไฟล์ (properties ของทุกแท็บ)
async function listAllSheets(): Promise<sheets_v4.Schema$Sheet[]> {
  const sheets = getClient();
  const meta = await sheets.spreadsheets.get({ spreadsheetId: SPREADSHEET_ID });
  return meta.data.sheets || [];
}

// หาชื่อ sheet (แท็บ) และเลข sheetId ของแท็บที่ตรงกับเดือน/ปีปัจจุบัน
// จำเป็นต้องรู้ "ชื่อแท็บ" ก่อนถึงจะอ้างอิง range (เช่น "8/2026!A2:J") ได้ถูกต้อง
// ถ้ายังไม่มีแท็บของเดือนนี้ (เช่น ยังไม่ได้สร้างไว้ล่วงหน้า) จะ fallback ไปใช้แท็บแรกสุดในไฟล์แทน
// แคชไว้ตาม "ชื่อแท็บที่ต้องการ" ด้วย เพื่อให้พอข้ามเดือน (เว็บรันข้ามเที่ยงคืนวันสิ้นเดือน) จะดึงแท็บใหม่ให้อัตโนมัติ
async function getSheetInfo(): Promise<{ name: string; id: number }> {
  const wantedTitle = getCurrentSheetTitle();
  if (cachedSheetName === wantedTitle && cachedSheetId !== null) {
    return { name: cachedSheetName, id: cachedSheetId };
  }
  const allSheets = await listAllSheets();
  const matched = allSheets.find((s) => s.properties?.title === wantedTitle);
  if (!matched) {
    console.warn(`ไม่พบแท็บ "${wantedTitle}" ในชีต — ใช้แท็บแรกสุดแทนไปก่อน`);
  }
  const props = (matched || allSheets[0]).properties!;
  cachedSheetName = props.title!;
  cachedSheetId = props.sheetId!;
  return { name: cachedSheetName, id: cachedSheetId };
}

// แปลงแถวดิบจากชีต (ของแท็บ sheetName หนึ่งแท็บ) ให้เป็น Task[] พร้อมกรองแถวว่างทิ้ง
function rowsToTasks(rows: string[][], sheetName: string): Task[] {
  return rows
    .map((row, i) => {
      // rowIndex = เลขแถวจริงในชีต (แถวแรกของข้อมูลคือแถวที่ 2)
      const task = { rowIndex: i + 2, sheet: sheetName } as Task;
      HEADERS.forEach((h, idx) => {
        task[h] = row[idx] || '';
      });
      return task;
    })
    // ตัดแถวที่ว่างเปล่าล้วนๆ ทิ้ง (เช่น แถวที่เคยถูก "ลบ" ไว้ หรือแถวบัฟเฟอร์เปล่าท้ายชีต)
    // ไม่งั้นหน้าเว็บจะโชว์แถวว่างๆ ปนอยู่ในตาราง
    .filter((task) => HEADERS.some((h) => task[h]));
}

// ดึงรายการงานทั้งหมด รวมจากแท็บเดือนที่แล้ว + เดือนนี้ + เดือนหน้า (เอาเฉพาะแท็บที่มีอยู่จริงในไฟล์)
// เดือนที่แล้ว/เดือนหน้า จะดึงมาแสดงได้อย่างเดียว (แก้ไข/ลบ ยังใช้ได้แค่กับงานเดือนนี้เท่านั้น
// ผ่าน updateTask/clearTask ที่ยังอ้างอิงแท็บเดือนปัจจุบันเสมอ)
export async function listTasks(): Promise<Task[]> {
  const sheets = getClient();
  const allSheets = await listAllSheets();

  const wantedTitles = [
    getSheetTitleForOffset(-1),
    getSheetTitleForOffset(0),
    getSheetTitleForOffset(1),
  ];
  const existingTitles = wantedTitles.filter((title) =>
    allSheets.some((s) => s.properties?.title === title)
  );

  const results = await Promise.all(
    existingTitles.map((sheetName) =>
      sheets.spreadsheets.values.get({
        spreadsheetId: SPREADSHEET_ID,
        range: `${sheetName}!A2:J`,
      })
    )
  );

  const allTasks: Task[] = [];
  results.forEach((result, idx) => {
    const rows = (result.data.values || []) as string[][];
    allTasks.push(...rowsToTasks(rows, existingTitles[idx]));
  });
  return allTasks;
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
