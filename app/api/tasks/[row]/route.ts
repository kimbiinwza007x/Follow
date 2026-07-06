import { NextRequest, NextResponse } from 'next/server';
import { updateTask, clearTask, TaskInput } from '@/lib/sheets';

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
