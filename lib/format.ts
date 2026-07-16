// ฟังก์ชันช่วยแปลง/จัดรูปแบบข้อมูล ใช้ร่วมกันระหว่าง component ต่างๆ ในหน้า Dashboard

// แปลงค่า "สถานะ" เป็นชื่อคลาสสี badge/pill
export function statusBadgeClass(status: string): string {
  if (status === 'เสร็จสมบูรณ์') return 'success';
  if (status === 'กำลังดำเนินการ') return 'warning';
  if (status === 'ยังไม่เริ่ม') return 'blood'; // เดิม 'coral'
  return 'default';
}

// แปลงค่า "ตอบหรือยัง" เป็นชื่อคลาสสี badge/pill (คนละชุดสีกับ statusBadgeClass)
export function answerBadgeClass(status: string): string {
  if (status === 'ตอบแล้ว') return 'success2';        // เขียวเข้ม (เดิม success)
  if (status === 'ตอบรับทราบแล้ว') return 'success';   // เขียวอ่อน (เดิม warning)
  if (status === 'ยังไม่ตอบ') return 'blood';
  if (status === 'โทรแล้ว') return 'teal';             // เดิม blue
  if (status === 'เราตอบให้แล้ว') return 'purple';
  if (status === 'รอหน่วยงานตอบ') return 'gray';        // เดิม orange
  return 'gray2';                                       // ไม่ต้องตอบ (เทาเข้มกว่า)
}

// แปลงค่า "การติดตามในไลน์" และ "Monthly" เป็นชื่อคลาสสี (ใช้กฎเดียวกันทั้งสองคอลัมน์
// เพราะค่าที่เป็นไปได้ของทั้งคู่มีคำคล้ายกัน เช่น "ยังไม่..." / "...แล้ว")
export function pillClass(value: string): string {
  if (!value) return 'default';
  if (value.includes('ยังไม่')) return 'danger';
  if (value.includes('กำลัง')) return 'warning';
  if (value.includes('แล้ว') || value.includes('เสร็จ')) return 'success';
  return 'default';
}

// แปลงข้อความวันที่ในชีต ("d/m/yyyy") ให้เป็น Date object เพื่อเอาไปเทียบช่วงวันที่
export function parseTaskDate(value: string): Date | null {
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
export function parseInputDate(value: string): Date | null {
  if (!value) return null;
  const [y, m, d] = value.split('-').map((p) => parseInt(p, 10));
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}
