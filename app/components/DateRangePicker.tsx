'use client';

// ตัวเลือกช่วงวันที่ (ปฏิทินแบบเลือกช่วง) — กดปุ่มแล้วเด้งป็อบอัปปฏิทิน 1 เดือน
// เลือกวันเริ่มแล้วเลือกวันจบ ได้ผลลัพธ์เป็นสตริง "yyyy-mm-dd" 2 ค่า ส่งกลับผ่าน onApply

import { useEffect, useMemo, useState } from 'react';

type DateRangePickerProps = {
  from: string; // ค่าช่วงวันที่ปัจจุบันที่เลือกไว้แล้ว (format yyyy-mm-dd หรือค่าว่าง)
  to: string;
  onApply: (from: string, to: string) => void; // เรียกตอนกด "ใช้ช่วงนี้" หรือ "ทั้งหมด"
};

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// ช่องวันในตารางปฏิทิน 1 ช่อง — inMonth บอกว่าเป็นวันของเดือนที่กำลังดูอยู่ไหม
// (ช่องสีเทาหัวท้ายตารางคือวันของเดือนก่อน/ถัดไปที่โผล่มาเติมให้ตารางเต็มแถว)
type Cell = { date: Date; inMonth: boolean };

// แปลง Date เป็นสตริง "yyyy-mm-dd" (รูปแบบเดียวกับ <input type="date">)
function toInputValue(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// แปลงกลับจากสตริง "yyyy-mm-dd" เป็น Date
// ใช้ new Date(y, m-1, d) แบบ local time แทน new Date(string) เพราะ new Date(string)
// จะตีความเป็นเวลา UTC ทำให้เทียบวันที่ผิดเพี้ยนสำหรับโซนเวลาไทย (UTC+7)
function fromInputValue(value: string): Date | null {
  if (!value) return null;
  const [y, m, d] = value.split('-').map((p) => parseInt(p, 10));
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

// แปลง Date เป็นข้อความ dd/mm/yyyy ไว้โชว์บนปุ่ม
function formatDMY(date: Date | null): string {
  if (!date) return 'dd/mm/yyyy';
  const d = String(date.getDate()).padStart(2, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${d}/${m}/${date.getFullYear()}`;
}

// เทียบว่าสองวันที่เป็น "วันเดียวกัน" ไหม (ไม่สนใจเวลา)
function sameDay(a: Date | null, b: Date | null): boolean {
  if (!a || !b) return false;
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function addDays(date: Date, n: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
}

// สร้างตารางวันของเดือนหนึ่งๆ เป็น array แบน 1 มิติ (คูณ 7 ได้พอดี ไม่มีเศษ)
// เติมวันของเดือนก่อนหน้า/ถัดไปเข้ามาให้ครบสัปดาห์แรกและสัปดาห์สุดท้าย
function buildFlatGrid(year: number, month: number): Cell[] {
  const firstOfMonth = new Date(year, month, 1);
  // getDay() ให้ 0=อาทิตย์..6=เสาร์ แต่ตารางนี้เริ่มที่วันจันทร์ เลยแปลงลำดับใหม่
  const startWeekday = (firstOfMonth.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const daysInPrevMonth = new Date(year, month, 0).getDate();

  const cells: Cell[] = [];
  // เติมวันท้ายๆ ของเดือนก่อนหน้า ให้ตารางเริ่มที่วันจันทร์พอดี
  for (let i = startWeekday - 1; i >= 0; i--) {
    cells.push({ date: new Date(year, month - 1, daysInPrevMonth - i), inMonth: false });
  }
  // วันจริงของเดือนนี้
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ date: new Date(year, month, d), inMonth: true });
  }
  // เติมวันต้นๆ ของเดือนถัดไป ให้ครบเป็นจำนวนทวีคูณของ 7
  while (cells.length % 7 !== 0) {
    cells.push({ date: addDays(cells[cells.length - 1].date, 1), inMonth: false });
  }
  return cells;
}

export default function DateRangePicker({ from, to, onApply }: DateRangePickerProps) {
  const [open, setOpen] = useState(false);
  // pendingStart/pendingEnd คือ "ค่าที่กำลังเลือกอยู่ในป็อบอัป" แยกจากค่าจริงที่ใช้กรอง (from/to)
  // เพื่อให้กด "ยกเลิก" แล้วทิ้งค่าที่เลือกไว้ได้ โดยไม่กระทบตัวกรองจริง
  const [pendingStart, setPendingStart] = useState<Date | null>(null);
  const [pendingEnd, setPendingEnd] = useState<Date | null>(null);
  const [viewYear, setViewYear] = useState(() => new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState(() => new Date().getMonth());

  // ทุกครั้งที่เปิดป็อบอัป ให้เซ็ตค่าเริ่มต้นของปฏิทินตามตัวกรองที่ใช้อยู่จริงในตอนนั้น
  useEffect(() => {
    if (!open) return;
    const start = fromInputValue(from);
    const end = fromInputValue(to);
    setPendingStart(start);
    setPendingEnd(end);
    // เลื่อนปฏิทินไปโชว์เดือนของวันที่เลือกไว้ (ถ้ายังไม่เคยเลือกเลย ให้โชว์เดือนปัจจุบัน)
    const anchor = start || end || new Date();
    setViewYear(anchor.getFullYear());
    setViewMonth(anchor.getMonth());
  }, [open, from, to]);

  // รายการปีให้เลือกใน dropdown: ปีปัจจุบัน ย้อนหลัง 3 ปี ถึงล่วงหน้า 1 ปี
  const yearOptions = useMemo(() => {
    const current = new Date().getFullYear();
    const years: number[] = [];
    for (let y = current - 3; y <= current + 1; y++) years.push(y);
    return years;
  }, []);

  // ตรรกะเลือกช่วงวันที่แบบ "คลิก 2 ครั้ง": ครั้งแรกตั้งวันเริ่ม ครั้งที่สองตั้งวันจบ
  // ถ้าเคยเลือกครบสองวันแล้ว คลิกใหม่จะเริ่มเลือกช่วงใหม่ (รีเซ็ต)
  function handleDayClick(date: Date) {
    if (!pendingStart || (pendingStart && pendingEnd)) {
      setPendingStart(date);
      setPendingEnd(null);
      return;
    }
    // ถ้าคลิกวันที่มาก่อนวันเริ่มเดิม ให้สลับกัน (กันกรณีผู้ใช้คลิกย้อนลำดับ)
    if (date < pendingStart) {
      setPendingEnd(pendingStart);
      setPendingStart(date);
    } else {
      setPendingEnd(date);
    }
  }

  // กด "ใช้ช่วงนี้" — ส่งค่าที่เลือกไว้กลับไปให้หน้าหลักใช้กรองจริง แล้วปิดป็อบอัป
  function handleApply() {
    onApply(pendingStart ? toInputValue(pendingStart) : '', pendingEnd ? toInputValue(pendingEnd) : '');
    setOpen(false);
  }

  // กด "ยกเลิก" หรือคลิกนอกป็อบอัป — ปิดโดยไม่บันทึกอะไร
  function handleBack() {
    setOpen(false);
  }

  // กด "ทั้งหมด" — ล้างตัวกรองวันที่ทันที (เทียบเท่าไม่กรองวันที่เลย)
  function handleAllTime() {
    onApply('', '');
    setOpen(false);
  }

  const cells = buildFlatGrid(viewYear, viewMonth);

  // ข้อความบนปุ่มเปิดป็อบอัป: โชว่วันที่ที่เลือกไว้ หรือ "ทั้งหมด" ถ้ายังไม่ได้กรอง
  const triggerLabel = from || to
    ? `${formatDMY(fromInputValue(from))} - ${formatDMY(fromInputValue(to))}`
    : 'ช่วงวันที่: ทั้งหมด';

  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>{triggerLabel}</button>
      <div
        className={`modal-overlay ${open ? 'open' : ''}`}
        onClick={(e) => { if (e.target === e.currentTarget) handleBack(); }}
      >
        <div className="calendar">
          {/* แถวเลือกเดือน/ปี ด้านบนป็อบอัป */}
          <div className="calendar__opts">
            <select value={viewMonth} onChange={(e) => setViewMonth(parseInt(e.target.value, 10))}>
              {MONTH_NAMES.map((m, i) => <option key={m} value={i}>{m}</option>)}
            </select>
            <select value={viewYear} onChange={(e) => setViewYear(parseInt(e.target.value, 10))}>
              {yearOptions.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>

          <div className="calendar__body">
            <div className="calendar__days">
              {WEEKDAYS.map((w, i) => <div key={i}>{w}</div>)}
            </div>

            <div className="calendar__dates">
              {cells.map((cell, i) => {
                // เช็คว่าวันนี้อยู่ในช่วงที่เลือกไหม (อยู่ระหว่างวันเริ่ม-วันจบ แบบไม่รวมหัวท้าย)
                const inRange = pendingStart && pendingEnd && cell.date > pendingStart && cell.date < pendingEnd;
                const isStart = sameDay(cell.date, pendingStart);
                const isEnd = sameDay(cell.date, pendingEnd);
                const isSelected = isStart || isEnd || !!inRange;

                // หาว่าในแถว (สัปดาห์) เดียวกันนี้ ช่องนี้เป็นช่องแรก/ช่องสุดท้ายที่ถูกเลือกหรือไม่
                // ใช้กำหนดว่ามุมไหนของพื้นหลังสีชมพูควรโค้งมน (ให้ดูเป็นแท่งต่อเนื่องข้ามแถว)
                const rowStart = Math.floor(i / 7) * 7;
                const rowEnd = rowStart + 6;
                let firstInRow = false;
                let lastInRow = false;
                if (isSelected) {
                  let first = -1;
                  let last = -1;
                  for (let j = rowStart; j <= rowEnd && j < cells.length; j++) {
                    const d = cells[j].date;
                    const sel = sameDay(d, pendingStart) || sameDay(d, pendingEnd) ||
                      (!!pendingStart && !!pendingEnd && d > pendingStart && d < pendingEnd);
                    if (sel) {
                      if (first === -1) first = j;
                      last = j;
                    }
                  }
                  firstInRow = i === first;
                  lastInRow = i === last;
                }

                const classes = [
                  'calendar__date',
                  !cell.inMonth ? 'calendar__date--grey' : '', // วันของเดือนอื่น (คลิกไม่ได้)
                  isSelected ? 'calendar__date--selected' : '',
                  firstInRow ? 'calendar__date--first-date' : '', // มุมซ้ายโค้ง
                  lastInRow ? 'calendar__date--last-date' : '',   // มุมขวาโค้ง
                  isStart ? 'calendar__date--range-start' : '',   // จุดเล็กใต้วันเริ่ม
                  isEnd ? 'calendar__date--range-end' : '',       // วงกลมทึบที่วันจบ
                ].filter(Boolean).join(' ');

                return (
                  <div
                    key={i}
                    className={classes}
                    onClick={() => cell.inMonth && handleDayClick(cell.date)}
                  >
                    <span>{cell.date.getDate()}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="calendar__buttons">
            <button type="button" className="calendar__button calendar__button--grey" onClick={handleAllTime}>ทั้งหมด</button>
            <button type="button" className="calendar__button calendar__button--grey" onClick={handleBack}>ยกเลิก</button>
            <button type="button" className="calendar__button calendar__button--primary" onClick={handleApply}>ใช้ช่วงนี้</button>
          </div>
        </div>
      </div>
    </>
  );
}
