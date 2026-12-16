// ⚠️ DEMO MODE — ข้อมูลทั้งหมดในไฟล์นี้เป็น "ข้อมูลจำลอง" เก็บใน localStorage ของเบราว์เซอร์เท่านั้น
// ใช้เมื่อยังไม่ได้ตั้งค่า Supabase (ไม่มี VITE_SUPABASE_URL)
import { defaultCategories } from '../lib/defaults';
import { currentMonth, shiftMonth, todayISO } from '../lib/dates';
import { calculateSettlement } from '../lib/settlement';
import type { Category, Member, Role, SettlementPayment, Transaction } from '../lib/types';
import { compressImage, isMonthClosed, type Repository, type Snapshot } from './repository';

const KEY = 'family-money-demo-v1';
type Store = Omit<Snapshot, 'me'>;

let memory: Store | null = null; // สำรองเมื่อ localStorage ใช้ไม่ได้
const listeners = new Set<() => void>();

function uid() {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `id-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function read(): Store {
  if (memory) return memory;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return (memory = JSON.parse(raw) as Store);
  } catch {
    /* ignore */
  }
  memory = seed();
  write(memory);
  return memory;
}
function write(s: Store) {
  memory = s;
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* storage เต็มหรือถูกปิด — ใช้ในหน่วยความจำต่อ */
  }
  listeners.forEach((l) => l());
}
function mutate(fn: (s: Store) => void) {
  const s = structuredClone(read());
  fn(s);
  write(s);
}

export function resetDemo() {
  memory = null;
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
  read();
  listeners.forEach((l) => l());
}

// ---------- สร้างข้อมูลจำลอง (deterministic) ----------
function rng(seedN: number) {
  let s = seedN;
  return () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
}

function seed(): Store {
  const r = rng(2569);
  const now = new Date().toISOString();
  const cur = currentMonth();
  const today = Number(todayISO().slice(8, 10));
  const txs: Transaction[] = [];
  const add = (date: string, p: Partial<Transaction> & Pick<Transaction, 'categoryId' | 'description' | 'amount' | 'paidBy'>) =>
    txs.push({ id: uid(), date, type: 'expense', recordedBy: p.paidBy, scope: 'shared', allocation: 'ratio', paymentMethod: 'transfer', note: null, receiptUrl: null, createdAt: now, updatedAt: now, deletedAt: null, ...p });
  const day = (month: string, d: number) => `${month}-${String(Math.max(1, Math.min(d, 28))).padStart(2, '0')}`;
  const amt = (min: number, max: number) => Math.round((min + r() * (max - min)) / 10) * 1000; // บาทลงท้าย 0 → สตางค์

  for (let i = 11; i >= 0; i--) {
    const m = shiftMonth(cur, -i);
    const lastDay = i === 0 ? Math.max(today, 2) : 28;
    const d = (n: number) => day(m, Math.min(n, lastDay));
    add(d(1), { type: 'income', categoryId: 'inc-salary', description: 'เงินเดือน (จำลอง)', amount: 4500000, paidBy: 'husband', scope: 'personal' });
    add(d(1), { type: 'income', categoryId: 'inc-salary', description: 'เงินเดือน (จำลอง)', amount: 3800000, paidBy: 'wife', scope: 'personal' });
    if (i === 0) {
      // เดือนปัจจุบัน: ตรงกับตัวอย่างในโจทย์ (สามี 11,000 / ภรรยา 9,000 → ภรรยาคืนสามี 1,000)
      add(d(2), { categoryId: 'exp-food', description: 'ซื้อของ Lotus\'s', amount: 500000, paidBy: 'husband' });
      add(d(3), { categoryId: 'exp-food', description: 'กับข้าวตลาดนัด', amount: 300000, paidBy: 'wife', paymentMethod: 'cash' });
      add(d(4), { categoryId: 'exp-household', description: 'ผงซักฟอก ทิชชู่', amount: 200000, paidBy: 'husband' });
      add(d(5), { categoryId: 'exp-household', description: 'เครื่องใช้ในครัว', amount: 400000, paidBy: 'wife', paymentMethod: 'credit_card' });
      add(d(6), { categoryId: 'exp-utility', description: 'ค่าไฟ กฟน.', amount: 300000, paidBy: 'husband' });
      add(d(7), { categoryId: 'exp-travel', description: 'เติมน้ำมัน', amount: 100000, paidBy: 'husband' });
      add(d(8), { categoryId: 'exp-travel', description: 'ค่าทางด่วน + BTS', amount: 200000, paidBy: 'wife' });
      add(d(9), { categoryId: 'exp-food', description: 'กาแฟส่วนตัว', amount: 15000, paidBy: 'husband', scope: 'personal', paymentMethod: 'cash' });
      add(d(10), { categoryId: 'exp-other', description: 'เครื่องสำอาง', amount: 100000, paidBy: 'wife', scope: 'personal', paymentMethod: 'credit_card' });
      continue;
    }
    const seasonal = m.endsWith('-04') || m.endsWith('-12') ? 1.3 : 1;
    add(d(3), { categoryId: 'exp-housing', description: 'ค่าส่วนกลางคอนโด', amount: 250000, paidBy: 'husband' });
    add(d(5), { categoryId: 'exp-utility', description: 'ค่าน้ำ ค่าไฟ', amount: amt(2200, 3600), paidBy: r() > 0.5 ? 'husband' : 'wife' });
    add(d(6), { categoryId: 'exp-phone', description: 'อินเทอร์เน็ตบ้าน', amount: 59900, paidBy: 'wife' });
    for (let k = 0; k < 4; k++) add(d(4 + k * 6), { categoryId: 'exp-food', description: ['ซื้อของ Lotus\'s', 'Big C', 'ตลาดสด', 'ข้าวเย็นนอกบ้าน'][k], amount: amt(1200, 2600 * seasonal), paidBy: k % 2 ? 'wife' : 'husband' });
    add(d(12), { categoryId: 'exp-household', description: 'ของใช้ในบ้าน', amount: amt(1500, 4000), paidBy: r() > 0.4 ? 'wife' : 'husband' });
    add(d(15), { categoryId: 'exp-travel', description: 'ค่าน้ำมัน', amount: amt(1500, 3000), paidBy: 'husband' });
    add(d(18), { categoryId: 'exp-pet', description: 'อาหารน้องหมา', amount: amt(800, 1500), paidBy: 'wife' });
    if (r() > 0.5) add(d(22), { categoryId: 'exp-fun', description: 'ดูหนัง/เที่ยว', amount: amt(1500, 6000 * seasonal), paidBy: r() > 0.5 ? 'husband' : 'wife' });
    if (seasonal > 1) add(d(25), { categoryId: 'exp-gift', description: 'ของขวัญเทศกาล', amount: amt(3000, 6000), paidBy: 'wife' });
    add(d(20), { categoryId: 'exp-food', description: 'ขนม/กาแฟ', amount: amt(500, 1500), paidBy: 'husband', scope: 'personal' });
    add(d(21), { categoryId: 'exp-other', description: 'ช้อปปิ้งส่วนตัว', amount: amt(800, 2500), paidBy: 'wife', scope: 'personal' });
  }

  // ปิดยอดและโอนคืนครบสำหรับเดือนเก่า, เดือนก่อนหน้าโอนแล้วบางส่วน
  const payments: SettlementPayment[] = [];
  const closings: Store['closings'] = [];
  for (let i = 11; i >= 1; i--) {
    const m = shiftMonth(cur, -i);
    const s = calculateSettlement(m, txs, [], 50);
    if (s.debtor && s.creditor) {
      const amount = i === 1 ? Math.round(s.amountDue / 2 / 100) * 100 : s.amountDue;
      payments.push({ id: uid(), month: m, from: s.debtor, to: s.creditor, amount, date: `${shiftMonth(m, 1)}-02`, note: 'โอนคืน (จำลอง)', recordedBy: s.debtor, createdAt: now });
    }
    if (i > 1) closings.push({ id: uid(), month: m, action: 'close', by: 'husband', at: `${shiftMonth(m, 1)}-02T09:00:00.000Z`, snapshot: s });
  }

  const members: Member[] = [
    { id: 'demo-husband', role: 'husband', nickname: 'ต้น (จำลอง)' },
    { id: 'demo-wife', role: 'wife', nickname: 'ฝน (จำลอง)' },
  ];
  return {
    members,
    settings: { familyName: 'ครอบครัวตัวอย่าง', husbandRatio: 50, inviteCode: 'DEMO1234' },
    categories: defaultCategories(),
    transactions: txs,
    payments,
    budgets: [
      { categoryId: 'exp-food', amount: 800000 },
      { categoryId: 'exp-household', amount: 500000 },
      { categoryId: 'exp-travel', amount: 400000 },
      { categoryId: 'exp-fun', amount: 300000 },
    ],
    closings,
  };
}

// ---------- Repository ----------
export function createDemoRepository(role: Role): Repository {
  const guardMonth = (date: string) => {
    if (isMonthClosed(read().closings, date.slice(0, 7))) throw new Error('เดือนนี้ปิดยอดแล้ว ต้องเปิดยอดใหม่ก่อนแก้ไข');
  };
  return {
    mode: 'demo',
    async load() {
      const s = read();
      return { ...structuredClone(s), me: s.members.find((m) => m.role === role)! };
    },
    subscribe(cb) {
      listeners.add(cb);
      const onStorage = (e: StorageEvent) => e.key === KEY && ((memory = null), cb()); // ซิงก์ระหว่างแท็บ
      window.addEventListener('storage', onStorage);
      return () => {
        listeners.delete(cb);
        window.removeEventListener('storage', onStorage);
      };
    },
    async saveTransaction(draft, id) {
      guardMonth(draft.date);
      const now = new Date().toISOString();
      mutate((s) => {
        if (id) {
          const i = s.transactions.findIndex((t) => t.id === id);
          if (i < 0) throw new Error('ไม่พบรายการ');
          if (s.transactions[i].recordedBy !== role) throw new Error('แก้ไขได้เฉพาะรายการที่คุณบันทึก');
          guardMonth(s.transactions[i].date);
          s.transactions[i] = { ...s.transactions[i], ...draft, updatedAt: now };
        } else {
          s.transactions.push({ ...draft, id: uid(), recordedBy: role, createdAt: now, updatedAt: now, deletedAt: null });
        }
      });
    },
    async deleteTransaction(id) {
      mutate((s) => {
        const t = s.transactions.find((x) => x.id === id);
        if (!t) return;
        if (t.recordedBy !== role) throw new Error('ลบได้เฉพาะรายการที่คุณบันทึก');
        guardMonth(t.date);
        t.deletedAt = new Date().toISOString();
      });
    },
    async restoreTransaction(id) {
      mutate((s) => {
        const t = s.transactions.find((x) => x.id === id);
        if (!t) return;
        guardMonth(t.date);
        t.deletedAt = null;
      });
    },
    async addPayment(d) {
      mutate((s) => s.payments.push({ ...d, id: uid(), recordedBy: role, createdAt: new Date().toISOString() }));
    },
    async deletePayment(id) {
      mutate((s) => {
        const p = s.payments.find((x) => x.id === id);
        if (p && p.recordedBy !== role) throw new Error('ลบได้เฉพาะรายการโอนที่คุณบันทึก');
        s.payments = s.payments.filter((x) => x.id !== id);
      });
    },
    async saveCategory(cat) {
      mutate((s) => {
        if (cat.id) {
          const i = s.categories.findIndex((c) => c.id === cat.id);
          if (i >= 0) s.categories[i] = { ...s.categories[i], ...cat } as Category;
        } else s.categories.push({ ...cat, id: uid() });
      });
    },
    async archiveCategory(id) {
      mutate((s) => {
        const c = s.categories.find((x) => x.id === id);
        if (c) c.archived = true;
      });
    },
    async setBudget(categoryId, amount) {
      mutate((s) => {
        s.budgets = s.budgets.filter((b) => b.categoryId !== categoryId);
        if (amount > 0) s.budgets.push({ categoryId, amount });
      });
    },
    async updateSettings(patch) {
      mutate((s) => void (s.settings = { ...s.settings, ...patch }));
    },
    async updateProfile({ nickname, avatarFile }) {
      let avatarUrl: string | undefined;
      if (avatarFile) avatarUrl = await blobToDataUrl(await compressImage(avatarFile, 256, 0.8));
      mutate((s) => {
        const m = s.members.find((x) => x.role === role)!;
        if (nickname) m.nickname = nickname;
        if (avatarUrl) m.avatarUrl = avatarUrl;
      });
    },
    async closeMonth(month, snapshot) {
      mutate((s) => s.closings.push({ id: uid(), month, action: 'close', by: role, at: new Date().toISOString(), snapshot }));
    },
    async reopenMonth(month, reason) {
      if (!reason.trim()) throw new Error('กรุณาระบุเหตุผลในการเปิดยอดใหม่');
      mutate((s) => s.closings.push({ id: uid(), month, action: 'reopen', by: role, at: new Date().toISOString(), reason }));
    },
    async uploadReceipt(file) {
      return blobToDataUrl(await compressImage(file, 1000, 0.6));
    },
    async receiptUrl(stored) {
      return stored;
    },
    async signOut() {},
  };
}

function blobToDataUrl(b: Blob): Promise<string> {
  return new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onload = () => res(fr.result as string);
    fr.onerror = rej;
    fr.readAsDataURL(b);
  });
}
