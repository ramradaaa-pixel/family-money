// วันที่: จัดเก็บเป็น ISO (ค.ศ.) แต่แสดงผลเป็น พ.ศ.
import { addMonths, format, parseISO } from 'date-fns';

export const TH_MONTHS = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
export const TH_MONTHS_SHORT = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];

export const toBE = (year: number) => year + 543;

export function todayISO(): string {
  return format(new Date(), 'yyyy-MM-dd');
}
export function currentMonth(): string {
  return format(new Date(), 'yyyy-MM');
}
export function shiftMonth(month: string, delta: number): string {
  return format(addMonths(parseISO(`${month}-01`), delta), 'yyyy-MM');
}
/** รายชื่อเดือน n เดือนล่าสุด สิ้นสุดที่ month (เรียงเก่า→ใหม่) */
export function lastMonths(month: string, n: number): string[] {
  return Array.from({ length: n }, (_, i) => shiftMonth(month, i - (n - 1)));
}

/** "2026-12" → "ธันวาคม 2569" */
export function formatMonthTH(month: string, short = false): string {
  const [y, m] = month.split('-').map(Number);
  return `${(short ? TH_MONTHS_SHORT : TH_MONTHS)[m - 1]} ${short ? String(toBE(y)).slice(2) : toBE(y)}`;
}
/** "2026-12-16" → "16 ธ.ค. 2569" */
export function formatDateTH(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return `${d} ${TH_MONTHS_SHORT[m - 1]} ${toBE(y)}`;
}
export function formatDateTimeTH(iso: string): string {
  const dt = new Date(iso);
  return `${formatDateTH(format(dt, 'yyyy-MM-dd'))} ${format(dt, 'HH:mm')} น.`;
}
