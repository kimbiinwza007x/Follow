'use client';

// Hook รวม state ของตัวกรองทั้งหมด + คำนวณรายการ option ของแต่ละตัวกรอง
// + คำนวณผลลัพธ์ที่กรองแล้ว (ใช้ทั้งตาราง การ์ดมือถือ และตัวเลขสรุป)

import { useMemo, useState } from 'react';
import { Task } from '@/lib/types';
import { parseInputDate, parseTaskDate } from '@/lib/format';

// คืนค่าวันที่วันนี้แบบ "yyyy-mm-dd" (รูปแบบเดียวกับ filterDateFrom/filterDateTo)
function getTodayInputValue(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function useTaskFilters(tasks: Task[]) {
  // ค่าตัวกรองต่างๆ ที่ผู้ใช้เลือกอยู่ตอนนี้ (เลือกได้หลายค่าพร้อมกัน ยกเว้นช่วงวันที่/คำค้นหา)
  // ช่วงวันที่เริ่มต้นเป็น "วันนี้" ทั้งคู่ เพื่อให้เปิดหน้ามาแล้วเห็นแค่งานของวันนี้ก่อน
  const [filterStatuses, setFilterStatuses] = useState<string[]>([]);
  const [filterAnswers, setFilterAnswers] = useState<string[]>([]);
  const [filterPersons, setFilterPersons] = useState<string[]>([]);
  const [filterTopics, setFilterTopics] = useState<string[]>([]);
  const [filterDateFrom, setFilterDateFrom] = useState(getTodayInputValue());
  const [filterDateTo, setFilterDateTo] = useState(getTodayInputValue());
  const [search, setSearch] = useState('');

  // รายการค่า "สถานะ" ที่มีอยู่จริงในข้อมูล (ใช้เติม option ในตัวกรอง)
  const statusOptions = useMemo(
    () => [...new Set(tasks.map((t) => t['สถานะ']).filter(Boolean))],
    [tasks]
  );

  // รายชื่อ "ผู้รับผิดชอบ" ทั้งหมดที่เคยปรากฏ (แยกจากกันถ้าในช่องเดียวมีหลายชื่อคั่นด้วยจุลภาค)
  const personOptions = useMemo(() => {
    const persons = new Set<string>();
    tasks.forEach((t) => {
      (t['ผู้รับผิดชอบ'] || '').split(',').map((s) => s.trim()).filter(Boolean).forEach((p) => persons.add(p));
    });
    return [...persons];
  }, [tasks]);

  // รายการค่า "ตอบหรือยัง" ที่มีอยู่จริง (ใช้เติม option ในตัวกรอง "ตอบหรือยัง")
  const filterAnswerOptions = useMemo(
    () => [...new Set(tasks.map((t) => t['ตอบหรือยัง']).filter(Boolean))],
    [tasks]
  );

  // รายการค่า "หัวข้อ" ที่มีอยู่จริง (ใช้เติม option ในตัวกรอง "หัวข้อ")
  const filterTopicOptions = useMemo(
    () => [...new Set(tasks.map((t) => t['หัวข้อ']).filter(Boolean))],
    [tasks]
  );

  // ผลลัพธ์หลังกรองด้วยเงื่อนไขทั้งหมด (สถานะ/ตอบหรือยัง/ผู้รับผิดชอบ/หัวข้อ/คำค้นหา/ช่วงวันที่)
  // ใช้ผลลัพธ์นี้ทั้งตาราง การ์ดมือถือ และตัวเลขสรุปด้านบน เพื่อให้ตรงกันเสมอ
  // ตัวกรองแบบเลือกหลายค่า: ถ้าไม่ได้เลือกอะไรเลย (length === 0) แปลว่าไม่กรองคอลัมน์นั้น
  const filtered = useMemo(() => {
    const fromDate = parseInputDate(filterDateFrom);
    const toDate = parseInputDate(filterDateTo);

    return tasks.filter((t) => {
      if (filterStatuses.length && !filterStatuses.includes(t['สถานะ'])) return false;
      if (filterAnswers.length && !filterAnswers.includes(t['ตอบหรือยัง'])) return false;
      if (filterTopics.length && !filterTopics.includes(t['หัวข้อ'])) return false;
      if (filterPersons.length) {
        // งานหนึ่งอาจมีผู้รับผิดชอบหลายคนคั่นด้วยจุลภาค — ถือว่าผ่านตัวกรองถ้ามีชื่อใดชื่อหนึ่ง
        // ที่เลือกไว้ตรงกับคนในงานนั้น
        const taskPersons = (t['ผู้รับผิดชอบ'] || '').split(',').map((s) => s.trim()).filter(Boolean);
        if (!filterPersons.some((p) => taskPersons.includes(p))) return false;
      }
      if (search) {
        const haystack = ((t['หน่วยงาน'] || '') + ' ' + (t['หัวข้อ'] || '')).toLowerCase();
        if (!haystack.includes(search.trim().toLowerCase())) return false;
      }
      if (fromDate || toDate) {
        const taskDate = parseTaskDate(t['วันที่']);
        if (!taskDate) return false;
        if (fromDate && taskDate < fromDate) return false;
        if (toDate && taskDate > toDate) return false;
      }
      return true;
    });
  }, [tasks, filterStatuses, filterAnswers, filterPersons, filterTopics, search, filterDateFrom, filterDateTo]);

  function resetFilters() {
    setFilterStatuses([]);
    setFilterAnswers([]);
    setFilterPersons([]);
    setFilterTopics([]);
    setFilterDateFrom('');
    setFilterDateTo('');
    setSearch('');
  }
  
  return {
    filtered,
    statusOptions,
    personOptions,
    filterAnswerOptions,
    filterTopicOptions,
    filterStatuses,
    setFilterStatuses,
    filterAnswers,
    setFilterAnswers,
    filterPersons,
    setFilterPersons,
    filterTopics,
    setFilterTopics,
    filterDateFrom,
    setFilterDateFrom,
    filterDateTo,
    setFilterDateTo,
    search,
    setSearch,
    resetFilters,
  };
}
