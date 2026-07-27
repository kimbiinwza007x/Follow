// ตารางข้อมูล (เดสก์ท็อป/แท็บเล็ต) — ซ่อนบนมือถือด้วย CSS media query ให้ TaskCardList โชว์แทน
// แต่ละแถวเป็นการ์ดแยก ไม่มีเส้นตาราง เรียงคอลัมน์: หน่วยงาน/ชื่อไลน์/สถานะ/ตอบหรือยัง/ผู้รับผิดชอบ/หัวข้อ/วันที่

import { Task } from '@/lib/types';
import { statusBadgeClass, answerBadgeClass } from '@/lib/format';

type TaskTableProps = {
  tasks: Task[];
  onEdit: (task: Task) => void;
  onDelete: (rowIndex: number) => void;
  onCopy: () => void;
};

export default function TaskTable({ tasks, onEdit, onDelete, onCopy }: TaskTableProps) {
  return (
    <section className="table-wrap">
      <div className="table-header">
        <span className="col-org">หน่วยงาน</span>
        <span className="col-status">สถานะ</span>
        <span className="col-answer">ตอบหรือยัง</span>
        <span className="col-person">ผู้รับผิดชอบ</span>
        <span className="col-topic">หัวข้อ</span>
        <span className="col-date">วันที่</span>
        <span className="col-actions"></span>
      </div>
      <div className="table-rows">
        {tasks.map((t) => (
          <div className="table-row" key={t.rowIndex}>
            <span className="col-org">
              <span className="cell-text">{t['หน่วยงาน']}</span>
              <button className="copy-btn" onClick={() => { navigator.clipboard.writeText(t['หน่วยงาน']); onCopy(); }} title="คัดลอก">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>
                คัดลอก
              </button>
              {t['ชื่อไลน์'] && (
                <>
                  <span className="cell-text cell-sub">{t['ชื่อไลน์']}</span>
                  <button className="copy-btn" onClick={() => { navigator.clipboard.writeText(t['ชื่อไลน์']); onCopy(); }} title="คัดลอก">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>
                    คัดลอก
                  </button>
                </>
              )}
            </span>
            <span className="col-status"><span className={`badge ${statusBadgeClass(t['สถานะ'])}`}>{t['สถานะ']}</span></span>
            <span className="col-answer"><span className={`badge ${answerBadgeClass(t['ตอบหรือยัง'])}`}>{t['ตอบหรือยัง']}</span></span>
            <span className="col-person">{t['ผู้รับผิดชอบ']}</span>
            <span className="col-topic">{t['หัวข้อ']}</span>
            <span className="col-date">{t['วันที่']}</span>
            <span className="col-actions row-actions">
              <button className="btn-edit" onClick={() => onEdit(t)}>แก้ไข</button>
            </span>
          </div>
        ))}
      </div>
      {tasks.length === 0 && <p className="muted">ไม่พบข้อมูลที่ตรงกับตัวกรอง</p>}
    </section>
  );
}