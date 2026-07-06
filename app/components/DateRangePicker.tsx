'use client';

import { useEffect, useMemo, useState } from 'react';

type DateRangePickerProps = {
  from: string;
  to: string;
  onApply: (from: string, to: string) => void;
};

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

type Cell = { date: Date; inMonth: boolean };

function toInputValue(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function fromInputValue(value: string): Date | null {
  if (!value) return null;
  const [y, m, d] = value.split('-').map((p) => parseInt(p, 10));
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

function formatDMY(date: Date | null): string {
  if (!date) return 'dd/mm/yyyy';
  const d = String(date.getDate()).padStart(2, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${d}/${m}/${date.getFullYear()}`;
}

function sameDay(a: Date | null, b: Date | null): boolean {
  if (!a || !b) return false;
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function addDays(date: Date, n: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
}

function buildFlatGrid(year: number, month: number): Cell[] {
  const firstOfMonth = new Date(year, month, 1);
  const startWeekday = (firstOfMonth.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const daysInPrevMonth = new Date(year, month, 0).getDate();

  const cells: Cell[] = [];
  for (let i = startWeekday - 1; i >= 0; i--) {
    cells.push({ date: new Date(year, month - 1, daysInPrevMonth - i), inMonth: false });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ date: new Date(year, month, d), inMonth: true });
  }
  while (cells.length % 7 !== 0) {
    cells.push({ date: addDays(cells[cells.length - 1].date, 1), inMonth: false });
  }
  return cells;
}

export default function DateRangePicker({ from, to, onApply }: DateRangePickerProps) {
  const [open, setOpen] = useState(false);
  const [pendingStart, setPendingStart] = useState<Date | null>(null);
  const [pendingEnd, setPendingEnd] = useState<Date | null>(null);
  const [viewYear, setViewYear] = useState(() => new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState(() => new Date().getMonth());

  useEffect(() => {
    if (!open) return;
    const start = fromInputValue(from);
    const end = fromInputValue(to);
    setPendingStart(start);
    setPendingEnd(end);
    const anchor = start || end || new Date();
    setViewYear(anchor.getFullYear());
    setViewMonth(anchor.getMonth());
  }, [open, from, to]);

  const yearOptions = useMemo(() => {
    const current = new Date().getFullYear();
    const years: number[] = [];
    for (let y = current - 3; y <= current + 1; y++) years.push(y);
    return years;
  }, []);

  function handleDayClick(date: Date) {
    if (!pendingStart || (pendingStart && pendingEnd)) {
      setPendingStart(date);
      setPendingEnd(null);
      return;
    }
    if (date < pendingStart) {
      setPendingEnd(pendingStart);
      setPendingStart(date);
    } else {
      setPendingEnd(date);
    }
  }

  function handleApply() {
    onApply(pendingStart ? toInputValue(pendingStart) : '', pendingEnd ? toInputValue(pendingEnd) : '');
    setOpen(false);
  }

  function handleBack() {
    setOpen(false);
  }

  function handleAllTime() {
    onApply('', '');
    setOpen(false);
  }

  const cells = buildFlatGrid(viewYear, viewMonth);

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
                const inRange = pendingStart && pendingEnd && cell.date > pendingStart && cell.date < pendingEnd;
                const isStart = sameDay(cell.date, pendingStart);
                const isEnd = sameDay(cell.date, pendingEnd);
                const isSelected = isStart || isEnd || !!inRange;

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
                  !cell.inMonth ? 'calendar__date--grey' : '',
                  isSelected ? 'calendar__date--selected' : '',
                  firstInRow ? 'calendar__date--first-date' : '',
                  lastInRow ? 'calendar__date--last-date' : '',
                  isStart ? 'calendar__date--range-start' : '',
                  isEnd ? 'calendar__date--range-end' : '',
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
