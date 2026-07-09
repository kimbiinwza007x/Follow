// API endpoint: /api/tasks
// รับผิดชอบ 2 อย่าง: "ดึงรายการงานทั้งหมด" (GET) และ "เพิ่มงานใหม่" (POST)
// ไฟล์นี้รันฝั่ง server เท่านั้น หน้าเว็บ (page.tsx) เรียกมาทาง fetch()

import { NextResponse } from 'next/server';
import { HEADERS, listTasks, appendTask, TaskInput } from '@/lib/sheets';

// GET /api/tasks — ดึงงานทั้งหมดจาก Google Sheet มาส่งกลับเป็น JSON
export async function GET() {
  try {
    const tasks = await listTasks();
    return NextResponse.json({ headers: HEADERS, tasks });
  } catch (err) {
    // ส่ง error message กลับไปให้หน้าเว็บโชว์ตรงๆ (เช่น ตอน credential ผิดพลาด)
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// POST /api/tasks — รับข้อมูลงานใหม่จากฟอร์ม แล้วเพิ่มลงชีตจริง
export async function POST(request: Request) {
  try {
    const body: TaskInput = await request.json();
    await appendTask(body);
    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
