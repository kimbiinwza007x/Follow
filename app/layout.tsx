// Layout หลักของทั้งเว็บ (Next.js เรียกไฟล์นี้ครอบทุกหน้าโดยอัตโนมัติ)
// ทำ 2 หน้าที่หลัก: ตั้งชื่อ/คำอธิบายเว็บ (metadata) และตั้งค่าโหมดสว่าง/มืดตอนโหลดหน้า

import type { Metadata } from 'next';
import './globals.css';

// ชื่อ/คำอธิบายที่โชว์บนแท็บเบราว์เซอร์และตอนแชร์ลิงก์
export const metadata: Metadata = {
  title: 'Dashboard ติดตามงาน By Scott',
  description: 'ติดตามงานจาก Google Sheet',
};

// สคริปต์เล็กๆ ที่ต้องรันทันทีก่อนหน้าเว็บแสดงผล (ก่อน React โหลดเสร็จด้วยซ้ำ)
// เพื่อตั้งค่า data-theme ให้ตรงกับที่ผู้ใช้เคยเลือกไว้ (เก็บใน localStorage)
// หรือถ้าไม่เคยเลือกเลย ก็ใช้ค่าตามธีมของระบบปฏิบัติการ (prefers-color-scheme)
// ถ้าไม่ทำแบบนี้ หน้าเว็บจะกระพริบเป็นโหมดสว่างแวบหนึ่งก่อนเปลี่ยนเป็นมืด (flash of wrong theme)
const themeInitScript = `
(function () {
  try {
    var t = localStorage.getItem('theme');
    if (!t) t = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', t);
  } catch (e) {}
})();
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th">
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
