'use client';

// ฟอร์มเพิ่ม/แก้ไขงาน — เป็น overlay ลอยทับหน้าจอ จัดการ state ของฟอร์มไว้ในตัวเอง
// ทั้งหมด (form/saving/ช่องเพิ่มชื่อคน-หัวข้อใหม่) ไม่ยุ่งกับ state ของหน้าหลัก

import { useEffect, useMemo, useState, FormEvent } from 'react';
import { HEADERS, Header, Task, TaskInput } from '@/lib/types';

const EMPTY_FORM = HEADERS.reduce((acc, h) => ({ ...acc, [h]: '' }), {} as TaskInput);

type TaskFormModalProps = {
  open: boolean;
  editingTask: Task | null; // null = โหมดเพิ่มงานใหม่, มีค่า = โหมดแก้ไขงานนี้
  tasks: Task[]; // ใช้คำนวณตัวเลือก dropdown จากค่าที่เคยมีอยู่จริงในชีต
  personOptions: string[]; // รายชื่อผู้รับผิดชอบทั้งหมดที่เคยมีในชีต (คำนวณไว้แล้วจาก useTaskFilters)
  onClose: () => void;
  onSaved: () => void; // เรียกหลังบันทึกสำเร็จ ให้หน้าหลักไปโหลดข้อมูลใหม่
};

export default function TaskFormModal({ open, editingTask, tasks, personOptions, onClose, onSaved }: TaskFormModalProps) {
  const [form, setForm] = useState<TaskInput>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  // ช่องกรอกชื่อคน/หัวข้อใหม่ (สำหรับปุ่ม "เพิ่ม" เล็กๆ ในฟอร์ม)
  const [newPersonText, setNewPersonText] = useState('');
  const [newTopicText, setNewTopicText] = useState('');

  // ทุกครั้งที่เปิดฟอร์ม ให้เซ็ตค่าเริ่มต้นตามโหมด (แก้ไข = เอาข้อมูลแถวนั้นมาใส่, เพิ่มใหม่ = ฟอร์มว่าง)
  useEffect(() => {
    if (!open) return;
    if (editingTask) {
      setForm(HEADERS.reduce((acc, h) => ({ ...acc, [h]: editingTask[h] || '' }), {} as TaskInput));
    } else {
      setForm(EMPTY_FORM);
    }
    setNewPersonText('');
    setNewTopicText('');
  }, [open, editingTask]);

  // ตัวเลือก dropdown "สถานะ" — รวมค่าพื้นฐาน + ค่าที่มีอยู่จริงในชีต + ค่าปัจจุบันของฟอร์ม
  // (กันกรณีแก้ไขงานที่มีค่าแปลกไม่อยู่ในลิสต์)
  const statusChoices = useMemo(() => {
    const set = new Set<string>(['กำลังดำเนินการ', 'เสร็จสมบูรณ์', 'รอดำเนินการ']);
    tasks.forEach((t) => { if (t['สถานะ']) set.add(t['สถานะ']); });
    if (form['สถานะ']) set.add(form['สถานะ']);
    return [...set];
  }, [tasks, form]);

  // ตัวเลือก dropdown "ตอบหรือยัง" (หลักการเดียวกับ statusChoices)
  const answerOptions = useMemo(() => {
    const set = new Set<string>(['ยังไม่ตอบ', 'ตอบรับทราบแล้ว', 'ตอบแล้ว']);
    tasks.forEach((t) => { if (t['ตอบหรือยัง']) set.add(t['ตอบหรือยัง']); });
    if (form['ตอบหรือยัง']) set.add(form['ตอบหรือยัง']);
    return [...set];
  }, [tasks, form]);

  // ตัวเลือก dropdown "การติดตามในไลน์"
  const lineTrackingOptions = useMemo(() => {
    const set = new Set<string>(['ยังไม่ได้คำตอบ', 'ได้คำตอบแล้ว']);
    tasks.forEach((t) => { if (t['การติดตามในไลน์']) set.add(t['การติดตามในไลน์']); });
    if (form['การติดตามในไลน์']) set.add(form['การติดตามในไลน์']);
    return [...set];
  }, [tasks, form]);

  // ตัวเลือก dropdown "Monthly"
  const monthlyOptions = useMemo(() => {
    const set = new Set<string>(['ไม่ทราบ', 'ใส่แล้ว']);
    tasks.forEach((t) => { if (t['Monthly']) set.add(t['Monthly']); });
    if (form['Monthly']) set.add(form['Monthly']);
    return [...set];
  }, [tasks, form]);

  // ตัวเลือก dropdown "หัวข้อ" (ดึงจากหัวข้อที่เคยมีในชีตทั้งหมด)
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

  function setField(field: Header, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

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

  // กด "บันทึก" ในฟอร์ม — ถ้ามี editingTask แปลว่าเป็นการแก้ไข (PUT) ถ้าไม่มีคือเพิ่มใหม่ (POST)
  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const url = editingTask ? `/api/tasks/${editingTask.rowIndex}` : '/api/tasks';
      const method = editingTask ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      onClose();
      onSaved(); // โหลดข้อมูลใหม่ทันทีหลังบันทึกสำเร็จ ให้ตารางอัปเดตตรงกับชีตจริง
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      alert('บันทึกไม่สำเร็จ: ' + message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className={`modal-overlay ${open ? 'open' : ''}`}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="modal">
        <h2>{editingTask ? 'แก้ไขงาน' : 'เพิ่มงานใหม่'}</h2>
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
            <button type="button" onClick={onClose}>ยกเลิก</button>
            <button type="submit" className="primary" disabled={saving}>{saving ? 'กำลังบันทึก...' : 'บันทึก'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
