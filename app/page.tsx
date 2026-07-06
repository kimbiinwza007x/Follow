'use client';

import { useEffect, useMemo, useState, FormEvent } from 'react';
import { HEADERS, Header, Task, TaskInput } from '@/lib/types';
import DateRangePicker from './components/DateRangePicker';
import ThemeToggle from './components/ThemeToggle';

const EMPTY_FORM = HEADERS.reduce((acc, h) => ({ ...acc, [h]: '' }), {} as TaskInput);

const POLL_INTERVAL_MS = 15000;

function badgeClass(status: string) {
  if (status === 'เสร็จสมบูรณ์') return 'success';
  if (status === 'กำลังดำเนินการ') return 'warning';
  if (status === 'ยังไม่เริ่ม') return 'coral';
  return 'default';
}


function badgexClass(status: string) {
  if (status === 'ตอบแล้ว') return 'success';
  if (status === 'ตอบรับทราบแล้ว') return 'warning';
  if (status === 'ยังไม่ตอบ') return 'blood';
  if (status === 'โทรแล้ว') return 'blue';
  if (status === 'เราตอบให้แล้ว') return 'purple';
  if (status === 'รอหน่วยงานตอบ') return 'orange';
  return 'gray';
}


function pillClass(value: string): string {
  if (!value) return 'default';
  if (value.includes('ยังไม่')) return 'danger';
  if (value.includes('กำลัง')) return 'warning';
  if (value.includes('แล้ว') || value.includes('เสร็จ')) return 'success';
  return 'default';
}

function parseTaskDate(value: string): Date | null {
  const parts = value.trim().split('/');
  if (parts.length !== 3) return null;
  const [d, m, y] = parts.map((p) => parseInt(p, 10));
  if (!d || !m || !y) return null;
  const date = new Date(y, m - 1, d);
  return isNaN(date.getTime()) ? null : date;
}

function parseInputDate(value: string): Date | null {
  if (!value) return null;
  const [y, m, d] = value.split('-').map((p) => parseInt(p, 10));
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

export default function DashboardPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [status, setStatus] = useState('กำลังโหลดข้อมูล...');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterAnswer, setFilterAnswer] = useState('');
  const [filterPerson, setFilterPerson] = useState('');
  const [filterDateFrom, setFilterDateFrom] = useState('');
  const [filterDateTo, setFilterDateTo] = useState('');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRow, setEditingRow] = useState<number | null>(null);
  const [form, setForm] = useState<TaskInput>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [newPersonText, setNewPersonText] = useState('');
  const [newTopicText, setNewTopicText] = useState('');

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

  useEffect(() => {
    loadTasks();
  }, []);

  useEffect(() => {
    const id = setInterval(() => {
      if (!modalOpen) loadTasks(true);
    }, POLL_INTERVAL_MS);
    return () => clearInterval(id);
  }, [modalOpen]);

  const statusOptions = useMemo(
    () => [...new Set(tasks.map((t) => t['สถานะ']).filter(Boolean))],
    [tasks]
  );

  const personOptions = useMemo(() => {
    const persons = new Set<string>();
    tasks.forEach((t) => {
      (t['ผู้รับผิดชอบ'] || '').split(',').map((s) => s.trim()).filter(Boolean).forEach((p) => persons.add(p));
    });
    return [...persons];
  }, [tasks]);

  const filterAnswerOptions = useMemo(
    () => [...new Set(tasks.map((t) => t['ตอบหรือยัง']).filter(Boolean))],
    [tasks]
  );

  const filtered = useMemo(() => {
    const fromDate = parseInputDate(filterDateFrom);
    const toDate = parseInputDate(filterDateTo);

    return tasks.filter((t) => {
      if (filterStatus && t['สถานะ'] !== filterStatus) return false;
      if (filterAnswer && t['ตอบหรือยัง'] !== filterAnswer) return false;
      if (filterPerson && !(t['ผู้รับผิดชอบ'] || '').includes(filterPerson)) return false;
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
  }, [tasks, filterStatus, filterAnswer, filterPerson, search, filterDateFrom, filterDateTo]);

  const statusChoices = useMemo(() => {
    const set = new Set<string>(['กำลังดำเนินการ', 'เสร็จสมบูรณ์', 'รอดำเนินการ']);
    statusOptions.forEach((s) => set.add(s));
    if (form['สถานะ']) set.add(form['สถานะ']);
    return [...set];
  }, [statusOptions, form]);

  const answerOptions = useMemo(() => {
    const set = new Set<string>(['ยังไม่ตอบ', 'ตอบรับทราบแล้ว', 'ตอบแล้ว']);
    tasks.forEach((t) => { if (t['ตอบหรือยัง']) set.add(t['ตอบหรือยัง']); });
    if (form['ตอบหรือยัง']) set.add(form['ตอบหรือยัง']);
    return [...set];
  }, [tasks, form]);

  const lineTrackingOptions = useMemo(() => {
    const set = new Set<string>(['ยังไม่ได้คำตอบ', 'ได้คำตอบแล้ว']);
    tasks.forEach((t) => { if (t['การติดตามในไลน์']) set.add(t['การติดตามในไลน์']); });
    if (form['การติดตามในไลน์']) set.add(form['การติดตามในไลน์']);
    return [...set];
  }, [tasks, form]);

  const monthlyOptions = useMemo(() => {
    const set = new Set<string>(['ไม่ทราบ', 'ใส่แล้ว']);
    tasks.forEach((t) => { if (t['Monthly']) set.add(t['Monthly']); });
    if (form['Monthly']) set.add(form['Monthly']);
    return [...set];
  }, [tasks, form]);

  const topicOptions = useMemo(() => {
    const set = new Set<string>();
    tasks.forEach((t) => { if (t['หัวข้อ']) set.add(t['หัวข้อ']); });
    if (form['หัวข้อ']) set.add(form['หัวข้อ']);
    return [...set];
  }, [tasks, form]);

  const currentPersons = useMemo(
    () => form['ผู้รับผิดชอบ'].split(',').map((s) => s.trim()).filter(Boolean),
    [form]
  );

  const personChoices = useMemo(() => {
    const set = new Set(personOptions);
    currentPersons.forEach((p) => set.add(p));
    return [...set];
  }, [personOptions, currentPersons]);

  function togglePerson(name: string) {
    const set = new Set(currentPersons);
    if (set.has(name)) set.delete(name);
    else set.add(name);
    setField('ผู้รับผิดชอบ', [...set].join(', '));
  }

  function addCustomPerson() {
    const name = newPersonText.trim();
    if (!name) return;
    const set = new Set(currentPersons);
    set.add(name);
    setField('ผู้รับผิดชอบ', [...set].join(', '));
    setNewPersonText('');
  }

  function addCustomTopic() {
    const topic = newTopicText.trim();
    if (!topic) return;
    setField('หัวข้อ', topic);
    setNewTopicText('');
  }

  const total = filtered.length;
  const done = filtered.filter((t) => t['สถานะ'] === 'เสร็จสมบูรณ์').length;
  const inProgress = filtered.filter((t) => t['สถานะ'] === 'กำลังดำเนินการ').length;
  const noReply = filtered.filter((t) => !t['ตอบหรือยัง'] || t['ตอบหรือยัง'] === 'ยังไม่ตอบ').length;

  function openAddModal() {
    setEditingRow(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  }

  function openEditModal(task: Task) {
    setEditingRow(task.rowIndex);
    setForm(HEADERS.reduce((acc, h) => ({ ...acc, [h]: task[h] || '' }), {} as TaskInput));
    setModalOpen(true);
  }

  function closeModal() {
    setModalOpen(false);
    setEditingRow(null);
  }

  function setField(field: Header, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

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
      await loadTasks();
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      alert('บันทึกไม่สำเร็จ: ' + message);
    } finally {
      setSaving(false);
    }
  }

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

      <section className="summary">
        <div className="card"><p className="label">งานทั้งหมด</p><p className="value">{total}</p></div>
        <div className="card success"><p className="label">เสร็จสมบูรณ์</p><p className="value">{done}</p></div>
        <div className="card warning"><p className="label">กำลังดำเนินการ</p><p className="value">{inProgress}</p></div>
        <div className="card danger"><p className="label">ยังไม่ตอบกลับ</p><p className="value">{noReply}</p></div>
      </section>

      <section className="filters">
        <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
          <option value="">สถานะ: ทั้งหมด</option>
          {statusOptions.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select value={filterAnswer} onChange={(e) => setFilterAnswer(e.target.value)}>
          <option value="">ตอบหรือยัง: ทั้งหมด</option>
          {filterAnswerOptions.map((a) => <option key={a} value={a}>{a}</option>)}
        </select>
        <select value={filterPerson} onChange={(e) => setFilterPerson(e.target.value)}>
          <option value="">ผู้รับผิดชอบ: ทั้งหมด</option>
          {personOptions.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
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

      <section className="card-list">
        {filtered.map((t) => (
          <div className="task-card" key={t.rowIndex}>
            <div className="task-card-top">
              <p className="task-card-org">{t['หน่วยงาน']}</p>
              {t['ตอบหรือยัง'] && <span className={`pill ${badgexClass(t['ตอบหรือยัง'])}`}>{t['ตอบหรือยัง']}</span>}
            </div>
            <p className="task-card-topic">{t['หัวข้อ']}</p>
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
