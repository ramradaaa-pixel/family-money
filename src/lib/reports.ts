// การสรุปข้อมูลสำหรับ Dashboard / รายงาน / งบประมาณ (ฟังก์ชันบริสุทธิ์ ทดสอบได้)
import { sum } from './money';
import type { Budget, Category, Role, Transaction } from './types';

const alive = (t: Transaction) => !t.deletedAt;
export const inMonth = (t: Transaction, month: string) => t.date.slice(0, 7) === month;
export const inYear = (t: Transaction, year: number) => t.date.slice(0, 4) === String(year);

export interface MonthSummary {
  month: string;
  income: number;
  expense: number;
  shared: number;
  personal: Record<Role, number>;
  paid: Record<Role, number>; // รายจ่ายทั้งหมดที่แต่ละคนจ่ายจริง
  sharedPaid: Record<Role, number>;
}

export function summarizeMonth(txs: Transaction[], month: string): MonthSummary {
  const list = txs.filter((t) => alive(t) && inMonth(t, month));
  const exp = list.filter((t) => t.type === 'expense');
  const shared = exp.filter((t) => t.scope === 'shared');
  const by = (arr: Transaction[], r: Role) => sum(arr.filter((t) => t.paidBy === r).map((t) => t.amount));
  const personal = exp.filter((t) => t.scope === 'personal');
  return {
    month,
    income: sum(list.filter((t) => t.type === 'income').map((t) => t.amount)),
    expense: sum(exp.map((t) => t.amount)),
    shared: sum(shared.map((t) => t.amount)),
    personal: { husband: by(personal, 'husband'), wife: by(personal, 'wife') },
    paid: { husband: by(exp, 'husband'), wife: by(exp, 'wife') },
    sharedPaid: { husband: by(shared, 'husband'), wife: by(shared, 'wife') },
  };
}

export interface CategoryTotal {
  category: Category;
  total: number;
  percent: number;
}

export function totalsByCategory(txs: Transaction[], categories: Category[], filter: (t: Transaction) => boolean): CategoryTotal[] {
  const list = txs.filter((t) => alive(t) && t.type === 'expense' && filter(t));
  const grand = sum(list.map((t) => t.amount));
  const map = new Map<string, number>();
  for (const t of list) map.set(t.categoryId, (map.get(t.categoryId) ?? 0) + t.amount);
  return [...map.entries()]
    .map(([id, total]) => ({
      category: categories.find((c) => c.id === id) ?? { id, name: 'ไม่ระบุหมวด', icon: '❔', type: 'expense' as const, sortOrder: 999 },
      total,
      percent: grand ? (total / grand) * 100 : 0,
    }))
    .sort((a, b) => b.total - a.total);
}

export interface Comparison {
  current: number;
  previous: number;
  diff: number;
  percent: number | null; // null เมื่อเดือนก่อนเป็น 0
}
export function compare(current: number, previous: number): Comparison {
  return { current, previous, diff: current - previous, percent: previous ? ((current - previous) / previous) * 100 : null };
}

export interface YearSummary {
  year: number;
  income: number;
  expense: number;
  shared: number;
  personal: Record<Role, number>;
  sharedPaid: Record<Role, number>;
  avgPerMonth: number;
  monthsWithData: number;
  topCategory: CategoryTotal | null;
  topMonth: { month: string; expense: number } | null;
  months: MonthSummary[];
}

export function summarizeYear(txs: Transaction[], categories: Category[], year: number): YearSummary {
  const months = Array.from({ length: 12 }, (_, i) => summarizeMonth(txs, `${year}-${String(i + 1).padStart(2, '0')}`));
  const withData = months.filter((m) => m.expense > 0 || m.income > 0);
  const expense = sum(months.map((m) => m.expense));
  const top = months.reduce<MonthSummary | null>((best, m) => (m.expense > (best?.expense ?? 0) ? m : best), null);
  return {
    year,
    income: sum(months.map((m) => m.income)),
    expense,
    shared: sum(months.map((m) => m.shared)),
    personal: { husband: sum(months.map((m) => m.personal.husband)), wife: sum(months.map((m) => m.personal.wife)) },
    sharedPaid: { husband: sum(months.map((m) => m.sharedPaid.husband)), wife: sum(months.map((m) => m.sharedPaid.wife)) },
    monthsWithData: withData.length,
    avgPerMonth: withData.length ? Math.round(expense / withData.length) : 0,
    topCategory: totalsByCategory(txs, categories, (t) => inYear(t, year))[0] ?? null,
    topMonth: top ? { month: top.month, expense: top.expense } : null,
    months,
  };
}

export type BudgetLevel = 'ok' | 'warn' | 'over';
export interface BudgetStatus {
  category: Category;
  budget: number;
  spent: number;
  remaining: number;
  percent: number;
  level: BudgetLevel;
}

/** สถานะงบประมาณของเดือน: เตือนเมื่อ ≥ 80% และเกินเมื่อ ≥ 100% */
export function budgetStatuses(txs: Transaction[], categories: Category[], budgets: Budget[], month: string): BudgetStatus[] {
  return budgets
    .filter((b) => b.amount > 0)
    .map((b) => {
      const category = categories.find((c) => c.id === b.categoryId);
      if (!category) return null;
      const spent = sum(txs.filter((t) => alive(t) && t.type === 'expense' && t.categoryId === b.categoryId && inMonth(t, month)).map((t) => t.amount));
      const percent = (spent / b.amount) * 100;
      const level: BudgetLevel = percent >= 100 ? 'over' : percent >= 80 ? 'warn' : 'ok';
      return { category, budget: b.amount, spent, remaining: b.amount - spent, percent, level };
    })
    .filter((x): x is BudgetStatus => x !== null);
}
