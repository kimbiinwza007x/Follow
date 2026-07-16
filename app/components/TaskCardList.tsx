// รายการแบบการ์ด — แสดงบนมือถือแทนตาราง (ซ่อนบนจอใหญ่ด้วย CSS media query)

import { Task } from '@/lib/types';
import { statusBadgeClass, answerBadgeClass, pillClass } from '@/lib/format';

type TaskCardListProps = {
  tasks: Task[];
  onEdit: (task: Task) => void;
  onDelete: (rowIndex: number) => void;
};

export default function TaskCardList({ tasks, onEdit, onDelete }: TaskCardListProps) {
  return (
    <section className="card-list">
      {tasks.map((t) => (
        <div className="task-card" key={t.rowIndex}>
          <div className="task-card-top">
            <p className="task-card-org">{t['หน่วยงาน']}</p>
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
