// ชนิดข้อมูลหลักของแอป — ใช้ร่วมกันทั้ง Demo Mode และ Supabase
// จำนวนเงินทั้งหมดเก็บเป็น "สตางค์" (จำนวนเต็ม) เพื่อหลีกเลี่ยงปัญหาทศนิยมของ floating point

export type Role = 'husband' | 'wife';
export type TxType = 'income' | 'expense';
export type Scope = 'shared' | 'personal';
export type PaymentMethod = 'cash' | 'transfer' | 'credit_card';
/** ใครรับผิดชอบค่าใช้จ่ายส่วนกลางรายการนี้: ตามสัดส่วน / สามี 100% / ภรรยา 100% */
export type Allocation = 'ratio' | 'husband' | 'wife';

export interface Member {
  id: string; // user id
  role: Role;
  nickname: string;
  avatarUrl?: string | null;
}

export interface Category {
  id: string;
  type: TxType;
  name: string;
  icon: string; // emoji
  sortOrder: number;
  archived?: boolean;
}

export interface Transaction {
  id: string;
  date: string; // YYYY-MM-DD (ค.ศ., มาตรฐาน ISO)
  type: TxType;
  categoryId: string;
  description: string;
  amount: number; // สตางค์ (> 0)
  recordedBy: Role;
  paidBy: Role;
  scope: Scope;
  allocation: Allocation;
  paymentMethod: PaymentMethod;
  note?: string | null;
  receiptUrl?: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
}

/** การโอนเงินคืนระหว่างสามีภรรยา — เก็บแยกจากรายจ่าย จึงไม่ถูกนับเป็นค่าใช้จ่ายใหม่ */
export interface SettlementPayment {
  id: string;
  month: string; // YYYY-MM เดือนที่ชำระยอดให้
  from: Role;
  to: Role;
  amount: number; // สตางค์
  date: string;
  note?: string | null;
  recordedBy: Role;
  createdAt: string;
}

export interface Budget {
  categoryId: string;
  amount: number; // สตางค์ต่อเดือน
}

export interface MonthClosing {
  id: string;
  month: string;
  action: 'close' | 'reopen';
  by: Role;
  at: string;
  reason?: string | null;
  snapshot?: unknown;
}

export interface FamilySettings {
  familyName: string;
  husbandRatio: number; // 0–100 เปอร์เซ็นต์ที่สามีรับผิดชอบ (ค่าเริ่มต้น 50)
  inviteCode?: string;
}
