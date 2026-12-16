// ⭐ ตรรกะคำนวณยอดหักลบค่าใช้จ่ายส่วนกลาง (แยกจาก UI ทั้งหมด)
//
// ต่อรายการส่วนกลาง:
//   ส่วนของสามี  = ปัดครึ่งขึ้น(จำนวนเงิน × สัดส่วนสามี)   (หรือ 100%/0% ถ้ากำหนดผู้รับผิดชอบเดียว)
//   ส่วนของภรรยา = จำนวนเงิน − ส่วนของสามี               (ผลรวมจึงตรงกับยอดจริงทุกสตางค์)
// รวมทั้งเดือน:
//   ยอดสุทธิสามี = สามีจ่ายจริง − ส่วนที่สามีต้องรับผิดชอบ
//   > 0  ภรรยาต้องคืนสามี | < 0  สามีต้องคืนภรรยา | = 0 ไม่มียอดค้าง
// แล้วหักยอดโอนคืนที่บันทึกไว้ของเดือนนั้น

import { applyPercent, sum } from './money';
import type { Role, SettlementPayment, Transaction } from './types';

export type SettlementStatus = 'none' | 'pending' | 'partial' | 'paid' | 'overpaid';

export interface SettlementItemLine {
  id: string;
  amount: number;
  paidBy: Role;
  husbandShare: number;
  wifeShare: number;
}

export interface SettlementResult {
  month: string;
  husbandRatio: number;
  sharedTotal: number;
  paid: Record<Role, number>; // ยอดที่แต่ละคนสำรองจ่ายจริง (ส่วนกลาง)
  responsible: Record<Role, number>; // ยอดที่แต่ละคนควรรับผิดชอบ
  /** ยอดสุทธิก่อนหักการโอน: บวก = ภรรยาต้องคืนสามี, ลบ = สามีต้องคืนภรรยา */
  husbandNet: number;
  /** ผู้ต้องโอน/ผู้รับ ตามยอดก่อนหักการโอน (null เมื่อไม่มียอด) */
  debtor: Role | null;
  creditor: Role | null;
  amountDue: number; // ยอดที่ต้องโอนคืน (ค่าบวก)
  amountPaid: number; // โอนคืนแล้ว (สุทธิไปในทิศทางที่ถูกต้อง)
  remaining: number; // คงค้าง (ค่าบวก; 0 เมื่อครบ)
  /** ยอดคงค้างแบบมีเครื่องหมาย หลังหักการโอน (บวก = ภรรยายังต้องคืนสามี) */
  remainingSigned: number;
  status: SettlementStatus;
  items: SettlementItemLine[];
  skippedDuplicates: number;
}

const other = (r: Role): Role => (r === 'husband' ? 'wife' : 'husband');

/** ส่วนที่สามีต้องรับผิดชอบของรายการเดียว */
export function husbandShareOf(tx: Pick<Transaction, 'amount' | 'allocation'>, husbandRatio: number): number {
  if (tx.allocation === 'husband') return tx.amount;
  if (tx.allocation === 'wife') return 0;
  return applyPercent(tx.amount, husbandRatio);
}

/** รายการที่นับเป็นค่าใช้จ่ายส่วนกลางของเดือน (ไม่รวมรายรับ / ส่วนตัว / ที่ถูกลบ / ต่างเดือน) */
export function isSharedExpenseInMonth(tx: Transaction, month: string): boolean {
  return tx.type === 'expense' && tx.scope === 'shared' && !tx.deletedAt && tx.date.slice(0, 7) === month;
}

export function calculateSettlement(
  month: string,
  transactions: Transaction[],
  payments: SettlementPayment[],
  husbandRatio = 50,
): SettlementResult {
  if (!/^\d{4}-\d{2}$/.test(month)) throw new Error(`invalid month: ${month}`);
  if (!Number.isInteger(husbandRatio) || husbandRatio < 0 || husbandRatio > 100) {
    throw new Error('husbandRatio must be an integer 0–100');
  }

  // ป้องกันการนับซ้ำ: รายการ id เดียวกันนับครั้งเดียว
  const seen = new Set<string>();
  let skippedDuplicates = 0;
  const items: SettlementItemLine[] = [];
  for (const tx of transactions) {
    if (!isSharedExpenseInMonth(tx, month)) continue;
    if (seen.has(tx.id)) {
      skippedDuplicates++;
      continue;
    }
    seen.add(tx.id);
    const husbandShare = husbandShareOf(tx, husbandRatio);
    items.push({ id: tx.id, amount: tx.amount, paidBy: tx.paidBy, husbandShare, wifeShare: tx.amount - husbandShare });
  }

  const sharedTotal = sum(items.map((i) => i.amount));
  const paid: Record<Role, number> = {
    husband: sum(items.filter((i) => i.paidBy === 'husband').map((i) => i.amount)),
    wife: sum(items.filter((i) => i.paidBy === 'wife').map((i) => i.amount)),
  };
  const responsible: Record<Role, number> = {
    husband: sum(items.map((i) => i.husbandShare)),
    wife: sum(items.map((i) => i.wifeShare)),
  };
  const husbandNet = paid.husband - responsible.husband;

  // การโอนคืน (นับ id ซ้ำครั้งเดียว): ภรรยา→สามี ลดยอดบวก, สามี→ภรรยา ลดยอดลบ
  const seenPay = new Set<string>();
  let wifeToHusband = 0;
  let husbandToWife = 0;
  for (const p of payments) {
    if (p.month !== month || seenPay.has(p.id) || p.amount <= 0 || p.from === p.to) continue;
    seenPay.add(p.id);
    if (p.from === 'wife') wifeToHusband += p.amount;
    else husbandToWife += p.amount;
  }
  const remainingSigned = husbandNet - wifeToHusband + husbandToWife;

  const debtor: Role | null = husbandNet > 0 ? 'wife' : husbandNet < 0 ? 'husband' : null;
  const creditor = debtor ? other(debtor) : null;
  const amountDue = Math.abs(husbandNet);
  const amountPaid = debtor === 'wife' ? wifeToHusband - husbandToWife : debtor === 'husband' ? husbandToWife - wifeToHusband : 0;

  let status: SettlementStatus;
  let remaining: number;
  if (amountDue === 0 && remainingSigned === 0) {
    status = 'none';
    remaining = 0;
  } else if (remainingSigned === 0) {
    status = 'paid';
    remaining = 0;
  } else if (Math.sign(remainingSigned) !== Math.sign(husbandNet)) {
    // โอนเกินยอด (หรือไม่มียอดแต่มีการโอน)
    status = 'overpaid';
    remaining = 0;
  } else {
    remaining = Math.abs(remainingSigned);
    status = remaining < amountDue ? 'partial' : 'pending';
  }

  return {
    month,
    husbandRatio,
    sharedTotal,
    paid,
    responsible,
    husbandNet,
    debtor,
    creditor,
    amountDue,
    amountPaid,
    remaining,
    remainingSigned,
    status,
    items,
    skippedDuplicates,
  };
}

export const STATUS_LABEL: Record<SettlementStatus, string> = {
  none: 'ไม่มียอดค้างชำระ',
  pending: 'รอชำระ',
  partial: 'ชำระบางส่วน',
  paid: 'ชำระครบแล้ว',
  overpaid: 'โอนเกินยอด',
};
