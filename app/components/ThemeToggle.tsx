'use client';

import { useEffect, useState } from 'react';

// ปุ่มสลับโหมดสว่าง/มืด
// ทำงานคู่กับสคริปต์ตั้งค่าธีมใน app/layout.tsx — ตัวนั้นตั้งค่าตอนโหลดหน้าครั้งแรก
// ส่วนปุ่มนี้ใช้ตอนผู้ใช้กดเปลี่ยนธีมเองระหว่างใช้งาน
export default function ThemeToggle() {
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  // อ่านค่าธีมปัจจุบัน (ที่ layout.tsx ตั้งไว้แล้วบน <html data-theme="...">)
  // มาเก็บใน state ของปุ่ม เพื่อโชว์ label ให้ตรงกับสถานะจริง
  useEffect(() => {
    const current = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    setTheme(current);
  }, []);

  // สลับธีม แล้วบันทึกลง localStorage ไว้ด้วย เพื่อให้จำค่าที่เลือกไว้
  // ตอนเปิดเว็บครั้งต่อไป (ให้สคริปต์ใน layout.tsx อ่านไปใช้)
  function toggle() {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('theme', next);
  }

  return (
    <button type="button" onClick={toggle}>
      {theme === 'dark' ? 'โหมดสว่าง' : 'โหมดมืด'}
    </button>
  );
}
