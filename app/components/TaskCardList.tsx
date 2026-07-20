// รายการแบบการ์ด — แสดงบนมือถือแทนตาราง (ซ่อนบนจอใหญ่ด้วย CSS media query)

import { Task } from '@/lib/types';
import { statusBadgeClass, answerBadgeClass, pillClass } from '@/lib/format';

type TaskCardListProps = {
  tasks: Task[];
  onEdit: (task: Task) => void;
  onDelete: (rowIndex: number) => void;
  onCopy: () => void;
};

export default function TaskCardList({ tasks, onEdit, onDelete ,onCopy}: TaskCardListProps) {
  return (
    <section className="card-list">
      {tasks.map((t) => (
        <div className="task-card" key={t.rowIndex}>
          <div className="task-card-top">
            <div className="task-card-org-row">
              <p className="task-card-org">{t['หน่วยงาน']}</p>
              <button className="copy-btn" onClick={() => { navigator.clipboard.writeText(t['หน่วยงาน']); onCopy(); }} title="คัดลอก">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>
                คัดลอก
              </button>
            </div>
            {/* ป้าย "ตอบหรือยัง" อยู่มุมขวาบน ติดกับชื่อหน่วยงาน */}
            {t['ตอบหรือยัง'] && <span className={`pill ${answerBadgeClass(t['ตอบหรือยัง'])}`}>{t['ตอบหรือยัง']}</span>}
          </div>
          <p className="task-card-topic">{t['หัวข้อ']}</p>
          {/* ป้ายที่เหลือ (สถานะ / การติดตามในไลน์ / Monthly) อยู่แถวใต้หัวข้อ */}
          <div className="pill-row">
            {t['สถานะ'] && <span className={`pill ${statusBadgeClass(t['สถานะ'])}`}>{t['สถานะ']}</span>}
            {t['การติดตามในไลน์'] && <span className={`pill ${pillClass(t['การติดตามในไลน์'])}`}>{t['การติดตามในไลน์']}</span>}
            {t['Monthly'] && <span className={`pill ${pillClass(t['Monthly'])}`}>{t['Monthly']}</span>}
          </div>
          <div className="task-card-bottom">
            <span className="muted">{t['ผู้รับผิดชอบ']}{t['ผู้รับผิดชอบ'] && t['วันที่'] ? ' · ' : ''}{t['วันที่']}</span>
            <div className="task-card-actions">
              <button className="btn-edit" onClick={() => onEdit(t)}>แก้ไข</button>
              <button className="btn-delete" onClick={() => onDelete(t.rowIndex)}>ลบ</button>
            </div>
          </div>
        </div>
      ))}
      {tasks.length === 0 && <p className="muted">ไม่พบข้อมูลที่ตรงกับตัวกรอง</p>}
    </section>
  );
}
