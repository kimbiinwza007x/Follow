'use client';

// หน้าเว็บหลักของ Dashboard ทั้งหมด (client component เพราะต้องใช้ state/interaction)
// โครงสร้างคร่าวๆ: โหลดข้อมูล -> กรอง/ค้นหา -> แสดงสรุปตัวเลข -> แสดงตาราง/การ์ด -> ฟอร์มเพิ่ม-แก้ไข

import { useEffect, useMemo, useState, FormEvent } from 'react';
import { HEADERS, Header, Task, TaskInput } from '@/lib/types';
import DateRangePicker from './components/DateRangePicker';
import ThemeToggle from './components/ThemeToggle';
import MultiSelectFilter from './components/MultiSelectFilter';

// ฟอร์มเปล่าเริ่มต้น (ทุกคอลัมน์เป็นค่าว่าง) ใช้ตอนเปิดฟอร์ม "เพิ่มงานใหม่"
const EMPTY_FORM = HEADERS.reduce((acc, h) => ({ ...acc, [h]: '' }), {} as TaskInput);

// ความถี่ในการดึงข้อมูลใหม่แบบอัตโนมัติ (auto refresh) หน่วยเป็นมิลลิวินาที
const POLL_INTERVAL_MS = 15000;

// แปลงค่า "สถานะ" เป็นชื่อคลาสสี badge/pill
function badgeClass(status: string) {
  if (status === 'เสร็จสมบูรณ์') return 'success';
  if (status === 'กำลังดำเนินการ') return 'warning';
  if (status === 'ยังไม่เริ่ม') return 'coral';
  return 'default';
}


// แปลงค่า "ตอบหรือยัง" เป็นชื่อคลาสสี badge/pill (คนละชุดสีกับ badgeClass ด้านบน)
function badgexClass(status: string) {
  if (status === 'ตอบแล้ว') return 'success';
  if (status === 'ตอบรับทราบแล้ว') return 'warning';
  if (status === 'ยังไม่ตอบ') return 'blood';
  if (status === 'โทรแล้ว') return 'blue';
  if (status === 'เราตอบให้แล้ว') return 'purple';
  if (status === 'รอหน่วยงานตอบ') return 'orange';
  return 'gray';
}


// แปลงค่า "การติดตามในไลน์" และ "Monthly" เป็นชื่อคลาสสี (ใช้กฎเดียวกันทั้งสองคอลัมน์
// เพราะค่าที่เป็นไปได้ของทั้งคู่มีคำคล้ายกัน เช่น "ยังไม่..." / "...แล้ว")
function pillClass(value: string): string {
  if (!value) return 'default';
  if (value.includes('ยังไม่')) return 'danger';
  if (value.includes('กำลัง')) return 'warning';
  if (value.includes('แล้ว') || value.includes('เสร็จ')) return 'success';
  return 'default';
}

// แปลงข้อความวันที่ในชีต ("d/m/yyyy") ให้เป็น Date object เพื่อเอาไปเทียบช่วงวันที่
function parseTaskDate(value: string): Date | null {
  const parts = value.trim().split('/');
  if (parts.length !== 3) return null;
  const [d, m, y] = parts.map((p) => parseInt(p, 10));
  if (!d || !m || !y) return null;
  const date = new Date(y, m - 1, d);
  return isNaN(date.getTime()) ? null : date;
}

// แปลงค่าจาก DateRangePicker ("yyyy-mm-dd") ให้เป็น Date object แบบ local time
// (ใช้ new Date(y, m-1, d) แทน new Date(string) เพื่อเลี่ยงปัญหาการตีความเป็น UTC
// ซึ่งจะทำให้เทียบวันที่คลาดเคลื่อนสำหรับโซนเวลาไทย)
function parseInputDate(value: string): Date | null {
  if (!value) return null;
  const [y, m, d] = value.split('-').map((p) => parseInt(p, 10));
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

export default function DashboardPage() {
  // ข้อมูลงานทั้งหมดที่ดึงมาจากชีต (ยังไม่ผ่านตัวกรองใดๆ)
  const [tasks, setTasks] = useState<Task[]>([]);
  // ข้อความสถานะแถบบนสุด เช่น "กำลังโหลด...", "อัปเดตล่าสุด ...", หรือ error
  const [status, setStatus] = useState('กำลังโหลดข้อมูล...');
  // ค่าตัวกรองต่างๆ ที่ผู้ใช้เลือกอยู่ตอนนี้ (select multiple เลือกได้หลายค่าพร้อมกัน)
  const [filterStatuses, setFilterStatuses] = useState<string[]>([]);
  const [filterAnswers, setFilterAnswers] = useState<string[]>([]);
  const [filterPersons, setFilterPersons] = useState<string[]>([]);
  const [filterTopics, setFilterTopics] = useState<string[]>([]);
  const [filterDateFrom, setFilterDateFrom] = useState('');
  const [filterDateTo, setFilterDateTo] = useState('');
  const [search, setSearch] = useState('');
  // สถานะของฟอร์มเพิ่ม/แก้ไขงาน (popup)
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRow, setEditingRow] = useState<number | null>(null); // null = โหมดเพิ่มใหม่, มีค่า = โหมดแก้ไขแถวนี้
  const [form, setForm] = useState<TaskInput>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  // ช่องกรอกชื่อคน/หัวข้อใหม่ (สำหรับปุ่ม "เพิ่ม" เล็กๆ ในฟอร์ม)
  const [newPersonText, setNewPersonText] = useState('');
  const [newTopicText, setNewTopicText] = useState('');

  // ดึงข้อมูลจาก /api/tasks มาใส่ใน state
  // silent = true ใช้ตอน auto refresh เบื้องหลัง จะได้ไม่โชว์ข้อความ "กำลังโหลด..." กระพริบทุกครั้ง
  async function loadTasks(silent = false) {
    if (!silent) setStatus('กำลังโหลดข้อมูล...');
    try {
      const res = await fetch('/api/tasks');
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setTasks(data.tasks);
      setStatus('อัปเดตล่าสุด ' + new Date().toLocaleString('th-TH'));
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setStatus('โหลดข้อมูลไม่สำเร็จ: ' + message);
    }
  }

  // โหลดข้อมูลครั้งแรกตอนเปิดหน้าเว็บ
  useEffect(() => {
    loadTasks();
  }, []);

  // Auto refresh: ตั้งเวลาดึงข้อมูลใหม่ทุก POLL_INTERVAL_MS มิลลิวินาที (แบบเงียบ)
  // ข้ามการรีเฟรชถ้ามี popup เพิ่ม/แก้ไขงานเปิดอยู่ จะได้ไม่รบกวนข้อมูลที่กำลังกรอก
  // cleanup function (return () => clearInterval) ล้าง timer เก่าทุกครั้งที่ modalOpen เปลี่ยน
  // เพื่อไม่ให้มี timer ซ้อนกันหลายตัว
  useEffect(() => {
    const id = setInterval(() => {
      if (!modalOpen) loadTasks(true);
    }, POLL_INTERVAL_MS);
    return () => clearInterval(id);
  }, [modalOpen]);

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

  // ตัวเลือก dropdown "สถานะ" ในฟอร์มเพิ่ม/แก้ไขงาน
  // รวมค่าพื้นฐาน + ค่าที่มีอยู่จริงในชีต + ค่าปัจจุบันของฟอร์ม (กันกรณีแก้ไขงานที่มีค่าแปลกไม่อยู่ในลิสต์)
  const statusChoices = useMemo(() => {
    const set = new Set<string>(['กำลังดำเนินการ', 'เสร็จสมบูรณ์', 'รอดำเนินการ']);
    statusOptions.forEach((s) => set.add(s));
    if (form['สถานะ']) set.add(form['สถานะ']);
    return [...set];
  }, [statusOptions, form]);

  // ตัวเลือก dropdown "ตอบหรือยัง" ในฟอร์ม (หลักการเดียวกับ statusChoices)
  const answerOptions = useMemo(() => {
    const set = new Set<string>(['ยังไม่ตอบ', 'ตอบรับทราบแล้ว', 'ตอบแล้ว']);
    tasks.forEach((t) => { if (t['ตอบหรือยัง']) set.add(t['ตอบหรือยัง']); });
    if (form['ตอบหรือยัง']) set.add(form['ตอบหรือยัง']);
    return [...set];
  }, [tasks, form]);

  // ตัวเลือก dropdown "การติดตามในไลน์" ในฟอร์ม
  const lineTrackingOptions = useMemo(() => {
    const set = new Set<string>(['ยังไม่ได้คำตอบ', 'ได้คำตอบแล้ว']);
    tasks.forEach((t) => { if (t['การติดตามในไลน์']) set.add(t['การติดตามในไลน์']); });
    if (form['การติดตามในไลน์']) set.add(form['การติดตามในไลน์']);
    return [...set];
  }, [tasks, form]);

  // ตัวเลือก dropdown "Monthly" ในฟอร์ม
  const monthlyOptions = useMemo(() => {
    const set = new Set<string>(['ไม่ทราบ', 'ใส่แล้ว']);
    tasks.forEach((t) => { if (t['Monthly']) set.add(t['Monthly']); });
    if (form['Monthly']) set.add(form['Monthly']);
    return [...set];
  }, [tasks, form]);

  // ตัวเลือก dropdown "หัวข้อ" ในฟอร์ม (ดึงจากหัวข้อที่เคยมีในชีตทั้งหมด)
  const topicOptions = useMemo(() => {
    const set = new Set<string>();
    tasks.forEach((t) => { if (t['หัวข้อ']) set.add(t['หัวข้อ']); });
    if (form['หัวข้อ']) set.add(form['หัวข้อ']);
    return [...set];
  }, [tasks, form]);

  // แตกค่า "ผู้รับผิดชอบ" ของฟอร์มปัจจุบัน (สตริงคั่นด้วยจุลภาค) เป็น array ของชื่อ
  // ใช้เช็คว่า checkbox คนไหนควรติ๊กอยู่บ้าง
  const currentPersons = useMemo(
    () => form['ผู้รับผิดชอบ'].split(',').map((s) => s.trim()).filter(Boolean),
    [form]
  );

  // รายชื่อทั้งหมดที่โชว์เป็น checkbox ในฟอร์ม (รวมชื่อที่เคยมีในชีต + ชื่อที่ติ๊กอยู่ในฟอร์มตอนนี้)
  const personChoices = useMemo(() => {
    const set = new Set(personOptions);
    currentPersons.forEach((p) => set.add(p));
    return [...set];
  }, [personOptions, currentPersons]);

  // ติ๊ก/ยกเลิกติ๊กชื่อคนรับผิดชอบ แล้วอัปเดตค่าฟอร์มเป็นสตริงคั่นด้วยจุลภาคใหม่
  function togglePerson(name: string) {
    const set = new Set(currentPersons);
    if (set.has(name)) set.delete(name);
    else set.add(name);
    setField('ผู้รับผิดชอบ', [...set].join(', '));
  }

  // เพิ่มชื่อคนใหม่ที่พิมพ์เอง (ที่ยังไม่มีในรายชื่อ) เข้าไปในฟอร์ม
  function addCustomPerson() {
    const name = newPersonText.trim();
    if (!name) return;
    const set = new Set(currentPersons);
    set.add(name);
    setField('ผู้รับผิดชอบ', [...set].join(', '));
    setNewPersonText('');
  }

  // ตั้งค่าฟิลด์ "หัวข้อ" เป็นข้อความที่พิมพ์เอง (ที่ยังไม่มีในรายการ dropdown)
  function addCustomTopic() {
    const topic = newTopicText.trim();
    if (!topic) return;
    setField('หัวข้อ', topic);
    setNewTopicText('');
  }

  // ตัวเลขสรุป 4 ช่องบนสุด — คำนวณจาก "filtered" (หลังกรองแล้ว) ไม่ใช่ tasks ทั้งหมด
  // เพื่อให้ตัวเลขตรงกับสิ่งที่เห็นในตาราง/การ์ดตอนนั้นเสมอ
  const total = filtered.length;
  const done = filtered.filter((t) => t['สถานะ'] === 'เสร็จสมบูรณ์').length;
  const inProgress = filtered.filter((t) => t['สถานะ'] === 'กำลังดำเนินการ').length;
  const noReply = filtered.filter((t) => !t['ตอบหรือยัง'] || t['ตอบหรือยัง'] === 'ยังไม่ตอบ').length;

  // เปิดฟอร์มแบบ "เพิ่มงานใหม่" (ฟอร์มว่างเปล่า)
  function openAddModal() {
    setEditingRow(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  }

  // เปิดฟอร์มแบบ "แก้ไขงาน" โดยเอาข้อมูลของแถวนั้นมาใส่ในฟอร์มก่อน
  function openEditModal(task: Task) {
    setEditingRow(task.rowIndex);
    setForm(HEADERS.reduce((acc, h) => ({ ...acc, [h]: task[h] || '' }), {} as TaskInput));
    setModalOpen(true);
  }

  // ปิดฟอร์ม (ไม่บันทึกอะไร)
  function closeModal() {
    setModalOpen(false);
    setEditingRow(null);
  }

  // อัปเดตค่าฟิลด์เดียวในฟอร์ม โดยคงค่าฟิลด์อื่นไว้เหมือนเดิม
  function setField(field: Header, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  // กด "บันทึก" ในฟอร์ม — ถ้ามี editingRow แปลว่าเป็นการแก้ไข (PUT) ถ้าไม่มีคือเพิ่มใหม่ (POST)
  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const url = editingRow ? `/api/tasks/${editingRow}` : '/api/tasks';
      const method = editingRow ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      closeModal();
      await loadTasks(); // โหลดข้อมูลใหม่ทันทีหลังบันทึกสำเร็จ ให้ตารางอัปเดตตรงกับชีตจริง
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      alert('บันทึกไม่สำเร็จ: ' + message);
    } finally {
      setSaving(false);
    }
  }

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
          <button className="primary" onClick={openAddModal}>+ เพิ่มงาน</button>
        </div>
      </header>

      {/* การ์ดสรุปตัวเลข 4 ช่อง (อิงจากข้อมูลหลังกรองแล้ว) */}
      <section className="summary">
        <div className="card"><p className="label">งานทั้งหมด</p><p className="value">{total}</p></div>
        <div className="card success"><p className="label">เสร็จสมบูรณ์</p><p className="value">{done}</p></div>
        <div className="card warning"><p className="label">กำลังดำเนินการ</p><p className="value">{inProgress}</p></div>
        <div className="card danger"><p className="label">ยังไม่ตอบกลับ</p><p className="value">{noReply}</p></div>
      </section>

      {/* แถวตัวกรอง: สถานะ / ตอบหรือยัง / ผู้รับผิดชอบ / ค้นหาข้อความ / ช่วงวันที่ */}
      <section className="filters">
        <MultiSelectFilter label="สถานะ" options={statusOptions} selected={filterStatuses} onChange={setFilterStatuses} />
        <MultiSelectFilter label="ตอบหรือยัง" options={filterAnswerOptions} selected={filterAnswers} onChange={setFilterAnswers} />
        <MultiSelectFilter label="ผู้รับผิดชอบ" options={personOptions} selected={filterPersons} onChange={setFilterPersons} />
        <MultiSelectFilter label="หัวข้อ" options={filterTopicOptions} selected={filterTopics} onChange={setFilterTopics} />
        <input
          type="text"
          placeholder="ค้นหาหน่วยงาน หรือหัวข้อ"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <DateRangePicker
          from={filterDateFrom}
          to={filterDateTo}
          onApply={(from, to) => { setFilterDateFrom(from); setFilterDateTo(to); }}
        />
      </section>

      {/* ตาราง — แสดงบนจอเดสก์ท็อป/แท็บเล็ต (ซ่อนบนมือถือด้วย CSS media query) */}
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
            {filtered.map((t) => (
              <tr key={t.rowIndex}>
                <td>{t['หน่วยงาน']}</td>
                <td>{t['หัวข้อ']}</td>
                <td><span className={`badge ${badgeClass(t['สถานะ'])}`}>{t['สถานะ']}</span></td>
                <td><span className={`badge ${badgexClass(t['ตอบหรือยัง'])}`}>{t['ตอบหรือยัง']}</span></td>
                <td>{t['ผู้รับผิดชอบ']}</td>
                <td>{t['วันที่']}</td>
                <td className="row-actions">
                  <button onClick={() => openEditModal(t)}>แก้ไข</button>
                  <button onClick={() => handleDelete(t.rowIndex)}>ลบ</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length === 0 && <p className="muted">ไม่พบข้อมูลที่ตรงกับตัวกรอง</p>}
      </section>

      {/* รายการแบบการ์ด — แสดงบนมือถือแทนตาราง (ซ่อนบนจอใหญ่ด้วย CSS media query) */}
      <section className="card-list">
        {filtered.map((t) => (
          <div className="task-card" key={t.rowIndex}>
            <div className="task-card-top">
              <p className="task-card-org">{t['หน่วยงาน']}</p>
              {/* ป้าย "ตอบหรือยัง" อยู่มุมขวาบน ติดกับชื่อหน่วยงาน */}
              {t['ตอบหรือยัง'] && <span className={`pill ${badgexClass(t['ตอบหรือยัง'])}`}>{t['ตอบหรือยัง']}</span>}
            </div>
            <p className="task-card-topic">{t['หัวข้อ']}</p>
            {/* ป้ายที่เหลือ (สถานะ / การติดตามในไลน์ / Monthly) อยู่แถวใต้หัวข้อ */}
            <div className="pill-row">
              {t['สถานะ'] && <span className={`pill ${badgeClass(t['สถานะ'])}`}>{t['สถานะ']}</span>}
              {t['การติดตามในไลน์'] && <span className={`pill ${pillClass(t['การติดตามในไลน์'])}`}>{t['การติดตามในไลน์']}</span>}
              {t['Monthly'] && <span className={`pill ${pillClass(t['Monthly'])}`}>{t['Monthly']}</span>}
            </div>
            <div className="task-card-bottom">
              <span className="muted">{t['ผู้รับผิดชอบ']}{t['ผู้รับผิดชอบ'] && t['วันที่'] ? ' · ' : ''}{t['วันที่']}</span>
              <div className="task-card-actions">
                <button onClick={() => openEditModal(t)}>แก้ไข</button>
                <button onClick={() => handleDelete(t.rowIndex)}>ลบ</button>
              </div>
            </div>
          </div>
        ))}
        {filtered.length === 0 && <p className="muted">ไม่พบข้อมูลที่ตรงกับตัวกรอง</p>}
      </section>

      {/* ฟอร์มเพิ่ม/แก้ไขงาน — เป็น overlay ลอยทับหน้าจอ เปิด/ปิดด้วย modalOpen */}
      <div
        className={`modal-overlay ${modalOpen ? 'open' : ''}`}
        onClick={(e) => { if (e.target === e.currentTarget) closeModal(); }}
      >
        <div className="modal">
          <h2>{editingRow ? 'แก้ไขงาน' : 'เพิ่มงานใหม่'}</h2>
          <form onSubmit={handleSave}>
            <label>หน่วยงาน
              <input required value={form['หน่วยงาน']} onChange={(e) => setField('หน่วยงาน', e.target.value)} />
            </label>
            <label>ชื่อไลน์
              <input value={form['ชื่อไลน์']} onChange={(e) => setField('ชื่อไลน์', e.target.value)} />
            </label>
            <label>สถานะ
              <select value={form['สถานะ']} onChange={(e) => setField('สถานะ', e.target.value)}>
                {statusChoices.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
            <label>ตอบหรือยัง
              <select value={form['ตอบหรือยัง']} onChange={(e) => setField('ตอบหรือยัง', e.target.value)}>
                {answerOptions.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
            <label>การติดตามในไลน์
              <select value={form['การติดตามในไลน์']} onChange={(e) => setField('การติดตามในไลน์', e.target.value)}>
                <option value="">- เลือก -</option>
                {lineTrackingOptions.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
            <label>Monthly
              <select value={form['Monthly']} onChange={(e) => setField('Monthly', e.target.value)}>
                <option value="">- เลือก -</option>
                {monthlyOptions.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
            <label>ผู้รับผิดชอบ
              {/* รายชื่อคนรับผิดชอบเป็น checkbox (เลือกได้หลายคน) แทนช่องพิมพ์ข้อความ */}
              <div className="checkbox-group">
                {personChoices.length === 0 && <span className="muted">ยังไม่มีรายชื่อ เพิ่มด้านล่างได้เลย</span>}
                {personChoices.map((p) => (
                  <label key={p} className="checkbox-item">
                    <input
                      type="checkbox"
                      checked={currentPersons.includes(p)}
                      onChange={() => togglePerson(p)}
                    />
                    {p}
                  </label>
                ))}
              </div>
              <div className="add-person-row">
                <input
                  type="text"
                  placeholder="เพิ่มชื่อคนใหม่"
                  value={newPersonText}
                  onChange={(e) => setNewPersonText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') { e.preventDefault(); addCustomPerson(); }
                  }}
                />
                <button type="button" onClick={addCustomPerson}>เพิ่ม</button>
              </div>
            </label>
            <label>หัวข้อ
              <select value={form['หัวข้อ']} onChange={(e) => setField('หัวข้อ', e.target.value)}>
                <option value="">- เลือก -</option>
                {topicOptions.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
              <div className="add-person-row">
                <input
                  type="text"
                  placeholder="เพิ่มหัวข้อใหม่"
                  value={newTopicText}
                  onChange={(e) => setNewTopicText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') { e.preventDefault(); addCustomTopic(); }
                  }}
                />
                <button type="button" onClick={addCustomTopic}>เพิ่ม</button>
              </div>
            </label>
            <label>งานเพิ่มเติม
              <input value={form['งานเพิ่มเติม']} onChange={(e) => setField('งานเพิ่มเติม', e.target.value)} />
            </label>
            <label>วันที่
              <input placeholder="d/m/yyyy" value={form['วันที่']} onChange={(e) => setField('วันที่', e.target.value)} />
            </label>
            <div className="modal-actions">
              <button type="button" onClick={closeModal}>ยกเลิก</button>
              <button type="submit" className="primary" disabled={saving}>{saving ? 'กำลังบันทึก...' : 'บันทึก'}</button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
