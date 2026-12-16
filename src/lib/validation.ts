// ตรวจสอบความถูกต้องของข้อมูลก่อนบันทึก (ใช้ทั้งฝั่งฟอร์มและก่อนส่งเข้า repository)
import { parseBaht } from './money';
import type { Allocation, Category, PaymentMethod, Role, Scope, TxType } from './types';

export interface TxFormInput {
  date: string;
  type: TxType;
  categoryId: string;
  description: string;
  amountText: string;
  paidBy: Role;
  scope: Scope;
  allocation: Allocation;
  paymentMethod: PaymentMethod;
  note: string;
}

export type FieldErrors = Partial<Record<keyof TxFormInput, string>>;

const MAX_AMOUNT = 100_000_000_00; // 100 ล้านบาท

export function validateTransaction(input: TxFormInput, categories: Category[]): { errors: FieldErrors; amount: number | null } {
  const errors: FieldErrors = {};
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date) || Number.isNaN(Date.parse(input.date))) errors.date = 'กรุณาเลือกวันที่';
  const amount = parseBaht(input.amountText);
  if (amount === null) errors.amountText = 'กรุณากรอกจำนวนเงินเป็นตัวเลข (ทศนิยมไม่เกิน 2 ตำแหน่ง)';
  else if (amount <= 0) errors.amountText = 'จำนวนเงินต้องมากกว่า 0';
  else if (amount > MAX_AMOUNT) errors.amountText = 'จำนวนเงินสูงเกินไป';
  const cat = categories.find((c) => c.id === input.categoryId);
  if (!cat) errors.categoryId = 'กรุณาเลือกหมวดหมู่';
  else if (cat.type !== input.type) errors.categoryId = 'หมวดหมู่ไม่ตรงกับประเภทรายการ';
  if (!input.description.trim()) errors.description = 'กรุณากรอกรายละเอียด';
  else if (input.description.length > 200) errors.description = 'รายละเอียดยาวเกิน 200 ตัวอักษร';
  if (input.note.length > 500) errors.note = 'หมายเหตุยาวเกิน 500 ตัวอักษร';
  return { errors, amount: Object.keys(errors).length ? null : amount };
}
