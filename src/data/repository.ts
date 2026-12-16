// สัญญา (interface) ของชั้นข้อมูล — UI ใช้ผ่าน interface นี้เท่านั้น
// มี 2 implementation: demoRepository (ข้อมูลจำลองใน localStorage) และ supabaseRepository (ฐานข้อมูลจริง)
import type { Budget, Category, FamilySettings, Member, MonthClosing, Role, SettlementPayment, Transaction } from '../lib/types';

export interface Snapshot {
  me: Member;
  members: Member[];
  settings: FamilySettings;
  categories: Category[];
  transactions: Transaction[]; // รวมรายการที่ถูกลบ (deletedAt) เพื่อให้กู้คืนได้
  payments: SettlementPayment[];
  budgets: Budget[];
  closings: MonthClosing[];
}

export type TxDraft = Omit<Transaction, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt' | 'recordedBy'>;
export type PaymentDraft = Omit<SettlementPayment, 'id' | 'createdAt' | 'recordedBy'>;

export interface Repository {
  readonly mode: 'demo' | 'supabase';
  load(): Promise<Snapshot>;
  /** แจ้งเมื่อข้อมูลเปลี่ยน (เช่น อีกฝ่ายบันทึกรายการ) คืนฟังก์ชันยกเลิก */
  subscribe(onChange: () => void): () => void;
  saveTransaction(draft: TxDraft, id?: string): Promise<void>;
  deleteTransaction(id: string): Promise<void>; // soft delete
  restoreTransaction(id: string): Promise<void>;
  addPayment(draft: PaymentDraft): Promise<void>;
  deletePayment(id: string): Promise<void>;
  saveCategory(cat: Omit<Category, 'id'> & { id?: string }): Promise<void>;
  archiveCategory(id: string): Promise<void>;
  setBudget(categoryId: string, amount: number): Promise<void>;
  updateSettings(patch: Partial<FamilySettings>): Promise<void>;
  updateProfile(patch: { nickname?: string; avatarFile?: File | null }): Promise<void>;
  closeMonth(month: string, snapshot: unknown): Promise<void>;
  reopenMonth(month: string, reason: string): Promise<void>;
  uploadReceipt(file: File): Promise<string>;
  receiptUrl(stored: string): Promise<string>;
  signOut(): Promise<void>;
}

export function isMonthClosed(closings: MonthClosing[], month: string): boolean {
  const last = closings.filter((c) => c.month === month).sort((a, b) => b.at.localeCompare(a.at))[0];
  return last?.action === 'close';
}

export const otherRole = (r: Role): Role => (r === 'husband' ? 'wife' : 'husband');

/** ย่อรูปก่อนเก็บ (ลดขนาดใบเสร็จ) คืน Blob JPEG */
export async function compressImage(file: File, maxSize = 1280, quality = 0.75): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = url;
    });
    const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('compress failed'))), 'image/jpeg', quality));
  } finally {
    URL.revokeObjectURL(url);
  }
}
