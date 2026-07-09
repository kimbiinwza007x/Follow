// API endpoint: /api/tasks/[row]
// [row] คือเลขแถวในชีต (rowIndex) ที่ส่งมาจากหน้าเว็บ เช่น /api/tasks/57
// รับผิดชอบ 2 อย่าง: "แก้ไขงาน" (PUT) และ "ลบงาน" (DELETE)

import { NextRequest, NextResponse } from 'next/server';
import { updateTask, clearTask, TaskInput } from '@/lib/sheets';

// PUT /api/tasks/57 — เขียนทับข้อมูลทั้งแถวของงานที่ rowIndex ที่ระบุ
export async function PUT(request: NextRequest, { params }: { params: Promise<{ row: string }> }) {
  try {
    const { row } = await params;
    const body: TaskInput = await request.json();
    await updateTask(parseInt(row, 10), body);
    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// DELETE /api/tasks/57 — ล้างข้อมูลในแถวนั้นให้ว่าง (ไม่ได้ลบแถวออกจากชีตจริง)
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ row: string }> }) {
  try {
    const { row } = await params;
    await clearTask(parseInt(row, 10));
    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
