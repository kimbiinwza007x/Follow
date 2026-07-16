// ตารางข้อมูล (เดสก์ท็อป/แท็บเล็ต) — ซ่อนบนมือถือด้วย CSS media query ให้ TaskCardList โชว์แทน

import { Task } from '@/lib/types';
import { statusBadgeClass, answerBadgeClass } from '@/lib/format';

type TaskTableProps = {
  tasks: Task[];
  onEdit: (task: Task) => void;
  onDelete: (rowIndex: number) => void;
};

export default function TaskTable({ tasks, onEdit, onDelete }: TaskTableProps) {
  return (
    <section className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>หน่วยงาน</th>
            <th>หัวข้อ</th>
            <th>สถานะ</th>
            <th>ตอบหรือยัง</th>
            <th>ผู้รับผิดชอบ</th>
            <th>วันที่</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {tasks.map((t) => (
            <tr key={t.rowIndex}>
              <td style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span>{t['หน่วยงาน']}</span>
                <button 
                    onClick={() => {
                      navigator.clipboard.writeText(t['หน่วยงาน']);
                    }}
                    style={{ cursor: 'pointer', padding: '2px 6px', fontSize: '0.8em' }}
                    title="คัดลอก"
                  >
                    Copy
                  </button>
              </td>
              <td>{t['หัวข้อ']}</td>
              <td><span className={`badge ${statusBadgeClass(t['สถานะ'])}`}>{t['สถานะ']}</span></td>
              <td><span className={`badge ${answerBadgeClass(t['ตอบหรือยัง'])}`}>{t['ตอบหรือยัง']}</span></td>
              <td>{t['ผู้รับผิดชอบ']}</td>
              <td>{t['วันที่']}</td>
              <td className="row-actions">
                <button className="btn-edit" onClick={() => onEdit(t)}>แก้ไข</button>
                <button className="btn-delete" onClick={() => onDelete(t.rowIndex)}>ลบ</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {tasks.length === 0 && <p className="muted">ไม่พบข้อมูลที่ตรงกับตัวกรอง</p>}
    </section>
  );
}
