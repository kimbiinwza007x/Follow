'use client';

// หน้าเว็บหลักของ Dashboard — ทำหน้าที่ประกอบส่วนต่างๆ เข้าด้วยกันเท่านั้น
// (ดึงข้อมูล/สถานะกรอง อยู่ใน hooks, UI แต่ละส่วนแยกเป็น component ในโฟลเดอร์ components/)

import { useState } from 'react';
import { Task } from '@/lib/types';
import { useTasks } from './hooks/useTasks';
import { useTaskFilters } from './hooks/useTaskFilters';
import ThemeToggle from './components/ThemeToggle';
import SummaryCards from './components/SummaryCards';
import FiltersBar from './components/FiltersBar';
import TaskTable from './components/TaskTable';
import TaskCardList from './components/TaskCardList';
import TaskFormModal from './components/TaskFormModal';
import { useToast } from './hooks/useToast';
import Toast from './components/Toast';


export default function DashboardPage() {
  // สถานะของฟอร์มเพิ่ม/แก้ไขงาน (popup) — editingTask = null คือโหมดเพิ่มใหม่
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);

  const { tasks, status, loadTasks } = useTasks(modalOpen);
  const filters = useTaskFilters(tasks);

  // ตัวเลขสรุป 4 ช่องบนสุด — คำนวณจาก "filtered" (หลังกรองแล้ว) ไม่ใช่ tasks ทั้งหมด
  // เพื่อให้ตัวเลขตรงกับสิ่งที่เห็นในตาราง/การ์ดตอนนั้นเสมอ
  const total = filters.filtered.length;
  const done = filters.filtered.filter((t) => t['สถานะ'] === 'เสร็จสมบูรณ์').length;
  const inProgress = filters.filtered.filter((t) => t['สถานะ'] === 'กำลังดำเนินการ').length;
  const noReply = filters.filtered.filter((t) => !t['ตอบหรือยัง'] || t['ตอบหรือยัง'] === 'ยังไม่ตอบ').length;

  function openAddModal() {
    setEditingTask(null);
    setModalOpen(true);
  }

  function openEditModal(task: Task) {
    setEditingTask(task);
    setModalOpen(true);
  }

  function closeModal() {
    setModalOpen(false);
    setEditingTask(null);
  }

  const { toastMessage, showToast } = useToast();
  // กด "ลบ" ในตาราง/การ์ด — ถามยืนยันก่อน แล้วค่อยเรียก DELETE
  async function handleDelete(rowIndex: number) {
    if (!confirm('ต้องการลบรายการนี้ใช่หรือไม่?')) return;
    try {
      const res = await fetch(`/api/tasks/${rowIndex}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      await loadTasks();
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      alert('ลบไม่สำเร็จ: ' + message);
    }
  }

  return (
    <div className="page">
      {/* หัวเว็บ: ชื่อ + เวลาที่อัปเดตล่าสุด + ปุ่มสลับธีม/รีเฟรช/เพิ่มงาน */}
      <header className="topbar">
        <div>
          <h1>Dashboard ติดตามงาน By Scott</h1>
          <p className="muted">{status}</p>
        </div>
        <div className="topbar-actions">
          <ThemeToggle />
          <button onClick={() => loadTasks()}>รีเฟรชข้อมูล</button>
          <Toast message={toastMessage} />
        </div>
      </header>

      <SummaryCards total={total} done={done} inProgress={inProgress} noReply={noReply} />

      <FiltersBar
        statusOptions={filters.statusOptions}
        filterStatuses={filters.filterStatuses}
        setFilterStatuses={filters.setFilterStatuses}
        filterAnswerOptions={filters.filterAnswerOptions}
        filterAnswers={filters.filterAnswers}
        setFilterAnswers={filters.setFilterAnswers}
        personOptions={filters.personOptions}
        filterPersons={filters.filterPersons}
        setFilterPersons={filters.setFilterPersons}
        filterTopicOptions={filters.filterTopicOptions}
        filterTopics={filters.filterTopics}
        setFilterTopics={filters.setFilterTopics}
        search={filters.search}
        setSearch={filters.setSearch}
        filterDateFrom={filters.filterDateFrom}
        filterDateTo={filters.filterDateTo}
        onApplyDateRange={(from, to) => { filters.setFilterDateFrom(from); filters.setFilterDateTo(to); }}
        onReset={filters.resetFilters}
      />

      <TaskTable tasks={filters.filtered} onEdit={openEditModal} onDelete={handleDelete} onCopy={() => showToast('คัดลอกแล้ว')} />
      <TaskCardList tasks={filters.filtered} onEdit={openEditModal} onDelete={handleDelete} onCopy={() => showToast('คัดลอกแล้ว')} />

      <button type="button" className="add-row-btn" onClick={openAddModal} title="เพิ่มงาน">+</button>

      <TaskFormModal
        open={modalOpen}
        editingTask={editingTask}
        tasks={tasks}
        personOptions={filters.personOptions}
        onClose={closeModal}
        onSaved={loadTasks}
      />
    </div>
  );
  
}
