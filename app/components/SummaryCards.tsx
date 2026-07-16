// การ์ดสรุปตัวเลข 4 ช่องด้านบนหน้า (งานทั้งหมด/เสร็จ/กำลังทำ/ยังไม่ตอบ)

type SummaryCardsProps = {
  total: number;
  done: number;
  inProgress: number;
  noReply: number;
};

export default function SummaryCards({ total, done, inProgress, noReply }: SummaryCardsProps) {
  return (
    <section className="summary">
      <div className="card total"><p className="label">งานทั้งหมด</p><p className="value">{total}</p></div>
      <div className="card success"><p className="label">เสร็จสมบูรณ์</p><p className="value">{done}</p></div>
      <div className="card warning"><p className="label">กำลังดำเนินการ</p><p className="value">{inProgress}</p></div>
      <div className="card danger"><p className="label">ยังไม่ตอบกลับ</p><p className="value">{noReply}</p></div>
    </section>
  );
}
