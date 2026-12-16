// เครื่องมือจัดการจำนวนเงิน — ทำงานกับ "สตางค์" (จำนวนเต็ม) เสมอ
// กฎการปัดเศษ: ปัดครึ่งขึ้น (half-up) ที่ระดับสตางค์ ใช้ทั่วทั้งแอป

/** แปลงบาท (number หรือ string เช่น "1,234.50") เป็นสตางค์ คืน null หากไม่ถูกต้อง */
export function parseBaht(input: string | number): number | null {
  const s = String(input).replace(/,/g, '').trim();
  if (!/^\d+(\.\d{0,2})?$/.test(s)) return null;
  const [whole, frac = ''] = s.split('.');
  const satang = Number(whole) * 100 + Number((frac + '00').slice(0, 2));
  return Number.isSafeInteger(satang) ? satang : null;
}

export function toBaht(satang: number): number {
  return satang / 100;
}

/** คูณจำนวนเงินด้วยเปอร์เซ็นต์ แล้วปัดครึ่งขึ้นเป็นสตางค์ (รองรับเปอร์เซ็นต์จำนวนเต็ม 0–100) */
export function applyPercent(satang: number, percent: number): number {
  if (!Number.isInteger(satang) || satang < 0) throw new Error('amount must be a non-negative integer (satang)');
  if (!Number.isInteger(percent) || percent < 0 || percent > 100) throw new Error('percent must be an integer 0–100');
  return Math.floor((satang * percent + 50) / 100);
}

const fmt2 = new Intl.NumberFormat('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmt0 = new Intl.NumberFormat('th-TH', { maximumFractionDigits: 0 });

/** แสดงเป็นบาท: 1,234.50 (ซ่อน .00 เมื่อ compact) */
export function formatBaht(satang: number, opts: { compact?: boolean; symbol?: boolean } = {}): string {
  const baht = satang / 100;
  const text = opts.compact && satang % 100 === 0 ? fmt0.format(baht) : fmt2.format(baht);
  return opts.symbol ? `฿${text}` : text;
}

export function sum(values: number[]): number {
  return values.reduce((a, b) => a + b, 0);
}
