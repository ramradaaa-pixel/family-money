import type { Category, PaymentMethod, Role, Scope } from './types';

export const DEFAULT_EXPENSE_CATEGORIES: Array<[string, string, string]> = [
  ['exp-food', '🍚', 'อาหารและเครื่องดื่ม'],
  ['exp-household', '🛒', 'ของใช้ในบ้าน'],
  ['exp-housing', '🏠', 'ค่าบ้าน / ค่าส่วนกลาง'],
  ['exp-utility', '💡', 'ค่าน้ำ / ค่าไฟ'],
  ['exp-phone', '📱', 'ค่าโทรศัพท์ / อินเทอร์เน็ต'],
  ['exp-travel', '🚗', 'ค่าน้ำมัน / ค่าเดินทาง'],
  ['exp-kids', '👶', 'ค่าใช้จ่ายบุตร'],
  ['exp-pet', '🐶', 'สัตว์เลี้ยง'],
  ['exp-medical', '🏥', 'ค่ารักษาพยาบาล'],
  ['exp-fun', '🎬', 'ท่องเที่ยว / บันเทิง'],
  ['exp-gift', '🎁', 'ของขวัญ / เทศกาล'],
  ['exp-other', '📦', 'อื่น ๆ'],
];
export const DEFAULT_INCOME_CATEGORIES: Array<[string, string, string]> = [
  ['inc-salary', '💼', 'เงินเดือน'],
  ['inc-bonus', '🎉', 'โบนัส'],
  ['inc-side', '💡', 'รายได้เสริม'],
  ['inc-interest', '🏦', 'ดอกเบี้ย'],
  ['inc-other', '💵', 'รายรับอื่น ๆ'],
];

export function defaultCategories(): Category[] {
  return [
    ...DEFAULT_EXPENSE_CATEGORIES.map(([id, icon, name], i) => ({ id, icon, name, type: 'expense' as const, sortOrder: i })),
    ...DEFAULT_INCOME_CATEGORIES.map(([id, icon, name], i) => ({ id, icon, name, type: 'income' as const, sortOrder: i })),
  ];
}

export const ROLE_LABEL: Record<Role, string> = { husband: 'สามี', wife: 'ภรรยา' };
export const ROLE_EMOJI: Record<Role, string> = { husband: '👨', wife: '👩' };
export const SCOPE_LABEL: Record<Scope, string> = { shared: 'ส่วนกลาง', personal: 'ส่วนตัว' };
export const METHOD_LABEL: Record<PaymentMethod, string> = { cash: 'เงินสด', transfer: 'โอน', credit_card: 'บัตรเครดิต' };
export const RATIO_PRESETS = [50, 60, 70, 40, 30];
