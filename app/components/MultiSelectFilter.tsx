'use client';

// ตัวกรองแบบ "slicer" — ปุ่ม dropdown ที่กดแล้วเด้งกล่อง checkbox ลงมาติดกับปุ่มเลย
// (ไม่ใช่ popup กลางจอแบบเดิม) เลือกได้หลายค่าพร้อมกัน ปิดเองเมื่อคลิกนอกกล่อง

import { useEffect, useRef, useState } from 'react';

type MultiSelectFilterProps = {
  label: string;
  options: string[];
  selected: string[];
  onChange: (selected: string[]) => void;
};

export default function MultiSelectFilter({ label, options, selected, onChange }: MultiSelectFilterProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  // ปิดกล่องเมื่อคลิกที่อื่นนอกตัวกรองนี้
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  function toggle(value: string) {
    if (selected.includes(value)) {
      onChange(selected.filter((v) => v !== value));
    } else {
      onChange([...selected, value]);
    }
  }

  const triggerLabel = selected.length === 0
    ? `${label}: ทั้งหมด`
    : `${label}: เลือก ${selected.length} รายการ`;

  return (
    <div className="slicer" ref={rootRef}>
      <button type="button" className="slicer-trigger" onClick={() => setOpen((o) => !o)}>
        <span>{triggerLabel}</span>
        <span className="slicer-chevron">▾</span>
      </button>
      {open && (
        <div className="slicer-panel">
          {options.length === 0 && <span className="muted">ไม่มีตัวเลือก</span>}
          {options.map((opt) => (
            <label key={opt} className="slicer-item">
              <input
                type="checkbox"
                checked={selected.includes(opt)}
                onChange={() => toggle(opt)}
              />
              <span>{opt}</span>
            </label>
          ))}
          {selected.length > 0 && (
            <button type="button" className="slicer-clear" onClick={() => onChange([])}>ล้างตัวเลือก</button>
          )}
        </div>
      )}
    </div>
  );
}
