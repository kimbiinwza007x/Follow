import { NextRequest, NextResponse } from 'next/server';
import { HEADERS, listTasks, appendTask, TaskInput } from '@/lib/sheets';

export async function GET() {
  try {
    const tasks = await listTasks();
    return NextResponse.json({ headers: HEADERS, tasks });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body: TaskInput = await request.json();
    await appendTask(body);
    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
