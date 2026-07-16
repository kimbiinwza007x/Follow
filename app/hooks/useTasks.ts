'use client';

// Hook สำหรับดึงข้อมูลงานจาก /api/tasks พร้อม auto-refresh เป็นระยะ
// แยกออกมาจาก page.tsx เพื่อให้ page.tsx โฟกัสแค่การประกอบ UI

import { useEffect, useState } from 'react';
import { Task } from '@/lib/types';

const POLL_INTERVAL_MS = 15000;

export function useTasks(pausePolling: boolean) {
  // ข้อมูลงานทั้งหมดที่ดึงมาจากชีต (ยังไม่ผ่านตัวกรองใดๆ)
  const [tasks, setTasks] = useState<Task[]>([]);
  // ข้อความสถานะแถบบนสุด เช่น "กำลังโหลด...", "อัปเดตล่าสุด ...", หรือ error
  const [status, setStatus] = useState('กำลังโหลดข้อมูล...');

  // ดึงข้อมูลจาก /api/tasks มาใส่ใน state
  // silent = true ใช้ตอน auto refresh เบื้องหลัง จะได้ไม่โชว์ข้อความ "กำลังโหลด..." กระพริบทุกครั้ง
  async function loadTasks(silent = false) {
    if (!silent) setStatus('กำลังโหลดข้อมูล...');
    try {
      const res = await fetch('/api/tasks');
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setTasks(data.tasks);
      setStatus('อัปเดตล่าสุด ' + new Date().toLocaleString('th-TH'));
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setStatus('โหลดข้อมูลไม่สำเร็จ: ' + message);
    }
  }

  // โหลดข้อมูลครั้งแรกตอนเปิดหน้าเว็บ
  useEffect(() => {
    loadTasks();
  }, []);

  // Auto refresh: ตั้งเวลาดึงข้อมูลใหม่ทุก POLL_INTERVAL_MS มิลลิวินาที (แบบเงียบ)
  // ข้าม refresh ถ้า pausePolling เป็น true (เช่น ตอน popup เพิ่ม/แก้ไขงานเปิดอยู่)
  // cleanup function ล้าง timer เก่าทุกครั้งที่ pausePolling เปลี่ยน เพื่อไม่ให้มี timer ซ้อนกันหลายตัว
  useEffect(() => {
    const id = setInterval(() => {
      if (!pausePolling) loadTasks(true);
    }, POLL_INTERVAL_MS);
    return () => clearInterval(id);
  }, [pausePolling]);

  return { tasks, status, loadTasks };
}
