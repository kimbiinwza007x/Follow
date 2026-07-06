export const HEADERS = [
  'หน่วยงาน',
  'ชื่อไลน์',
  'สถานะ',
  'ตอบหรือยัง',
  'การติดตามในไลน์',
  'Monthly',
  'ผู้รับผิดชอบ',
  'หัวข้อ',
  'งานเพิ่มเติม',
  'วันที่',
] as const;

export type Header = (typeof HEADERS)[number];

export type TaskInput = Record<Header, string>;

export type Task = TaskInput & { rowIndex: number };
