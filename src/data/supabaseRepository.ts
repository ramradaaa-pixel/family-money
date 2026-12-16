// ชั้นข้อมูลจริงผ่าน Supabase — ใช้เฉพาะ anon key (สิทธิ์ถูกควบคุมด้วย RLS ในฐานข้อมูล)
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Category, Member, MonthClosing, Role, SettlementPayment, Transaction } from '../lib/types';
import { compressImage, type Repository, type Snapshot } from './repository';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(url && anonKey);
export const supabase: SupabaseClient | null = isSupabaseConfigured ? createClient(url!, anonKey!) : null;

function sb(): SupabaseClient {
  if (!supabase) throw new Error('ยังไม่ได้ตั้งค่า Supabase');
  return supabase;
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function check<R extends { data: any; error: { message: string } | null }>(res: R): NonNullable<R['data']> {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

// ---------- Auth & การเข้าร่วมครอบครัว ----------
export const auth = {
  async signIn(email: string, password: string) {
    check(await sb().auth.signInWithPassword({ email, password }));
  },
  async signUp(email: string, password: string) {
    const data = check(await sb().auth.signUp({ email, password }));
    return { needsConfirm: !data.session };
  },
  async resetPassword(email: string) {
    check(await sb().auth.resetPasswordForEmail(email, { redirectTo: window.location.origin }));
  },
  async createFamily(name: string, role: Role, nickname: string) {
    check(await sb().rpc('create_family', { p_name: name, p_role: role, p_nickname: nickname }));
  },
  async joinFamily(code: string, nickname: string) {
    check(await sb().rpc('join_family', { p_invite_code: code, p_nickname: nickname }));
  },
  async hasFamily(): Promise<boolean> {
    const { data: u } = await sb().auth.getUser();
    if (!u.user) return false;
    const rows = check(await sb().from('family_members').select('user_id').eq('user_id', u.user.id));
    return (rows ?? []).length > 0;
  },
};

// ---------- แปลง row ↔ model ----------
/* eslint-disable @typescript-eslint/no-explicit-any */
const toTx = (r: any): Transaction => ({
  id: r.id,
  date: r.date,
  type: r.type,
  categoryId: r.category_id,
  description: r.description,
  amount: Number(r.amount_satang),
  recordedBy: r.recorded_by,
  paidBy: r.paid_by,
  scope: r.scope,
  allocation: r.allocation,
  paymentMethod: r.payment_method,
  note: r.note,
  receiptUrl: r.receipt_path,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
  deletedAt: r.deleted_at,
});
const toPayment = (r: any): SettlementPayment => ({
  id: r.id, month: r.month, from: r.from_role, to: r.to_role, amount: Number(r.amount_satang), date: r.paid_on, note: r.note, recordedBy: r.recorded_by, createdAt: r.created_at,
});
const toCategory = (r: any): Category => ({ id: r.id, type: r.type, name: r.name, icon: r.icon, sortOrder: r.sort_order, archived: r.archived });
const toClosing = (r: any): MonthClosing => ({ id: r.id, month: r.month, action: r.action, by: r.by_role, at: r.at, reason: r.reason, snapshot: r.snapshot });
const toMember = (r: any): Member => ({ id: r.user_id, role: r.role, nickname: r.nickname, avatarUrl: r.avatar_url });

export async function createSupabaseRepository(): Promise<Repository> {
  const client = sb();
  const { data: u } = await client.auth.getUser();
  if (!u.user) throw new Error('ยังไม่ได้เข้าสู่ระบบ');
  const userId = u.user.id;
  const meRow = check(await client.from('family_members').select('*').eq('user_id', userId).single());
  const familyId: string = (meRow as any).family_id;

  return {
    mode: 'supabase',
    async load(): Promise<Snapshot> {
      const [members, fam, cats, txs, pays, budgets, closings] = await Promise.all([
        client.from('family_members').select('*'),
        client.from('families').select('*').single(),
        client.from('categories').select('*').order('sort_order'),
        client.from('transactions').select('*').order('date', { ascending: false }).limit(20000),
        client.from('settlement_payments').select('*'),
        client.from('budgets').select('*'),
        client.from('month_closings').select('*').order('at'),
      ]);
      const ms = (check(members) as any[]).map(toMember);
      const f = check(fam) as any;
      return {
        me: ms.find((m) => m.id === userId)!,
        members: ms,
        settings: { familyName: f.name, husbandRatio: f.husband_ratio, inviteCode: f.invite_code },
        categories: (check(cats) as any[]).map(toCategory),
        transactions: (check(txs) as any[]).map(toTx),
        payments: (check(pays) as any[]).map(toPayment),
        budgets: (check(budgets) as any[]).map((b) => ({ categoryId: b.category_id, amount: Number(b.amount_satang) })),
        closings: (check(closings) as any[]).map(toClosing),
      };
    },
    subscribe(onChange) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const fire = () => {
        clearTimeout(timer);
        timer = setTimeout(onChange, 300);
      };
      const tables = ['transactions', 'settlement_payments', 'categories', 'budgets', 'month_closings', 'family_members'];
      const ch = client.channel(`family-${familyId}`);
      for (const table of tables) ch.on('postgres_changes', { event: '*', schema: 'public', table, filter: `family_id=eq.${familyId}` }, fire);
      ch.on('postgres_changes', { event: '*', schema: 'public', table: 'families', filter: `id=eq.${familyId}` }, fire);
      ch.subscribe();
      return () => {
        clearTimeout(timer);
        client.removeChannel(ch);
      };
    },
    async saveTransaction(d, id) {
      const row = {
        date: d.date, type: d.type, category_id: d.categoryId, description: d.description, amount_satang: d.amount, paid_by: d.paidBy,
        scope: d.scope, allocation: d.allocation, payment_method: d.paymentMethod, note: d.note || null, receipt_path: d.receiptUrl || null,
      };
      if (id) {
        const rows = check(await client.from('transactions').update(row).eq('id', id).select('id'));
        if (!rows?.length) throw new Error('แก้ไขได้เฉพาะรายการที่คุณบันทึก');
      } else check(await client.from('transactions').insert(row));
    },
    async deleteTransaction(id) {
      const rows = check(await client.from('transactions').update({ deleted_at: new Date().toISOString() }).eq('id', id).select('id'));
      if (!rows?.length) throw new Error('ลบได้เฉพาะรายการที่คุณบันทึก');
    },
    async restoreTransaction(id) {
      const rows = check(await client.from('transactions').update({ deleted_at: null }).eq('id', id).select('id'));
      if (!rows?.length) throw new Error('กู้คืนได้เฉพาะรายการที่คุณบันทึก');
    },
    async addPayment(d) {
      check(await client.from('settlement_payments').insert({ month: d.month, from_role: d.from, to_role: d.to, amount_satang: d.amount, paid_on: d.date, note: d.note || null }));
    },
    async deletePayment(id) {
      const rows = check(await client.from('settlement_payments').delete().eq('id', id).select('id'));
      if (!rows?.length) throw new Error('ลบได้เฉพาะรายการโอนที่คุณบันทึก');
    },
    async saveCategory(c) {
      const row = { type: c.type, name: c.name, icon: c.icon, sort_order: c.sortOrder, archived: c.archived ?? false };
      if (c.id) check(await client.from('categories').update(row).eq('id', c.id));
      else check(await client.from('categories').insert(row));
    },
    async archiveCategory(id) {
      check(await client.from('categories').update({ archived: true }).eq('id', id));
    },
    async setBudget(categoryId, amount) {
      if (amount > 0) check(await client.from('budgets').upsert({ family_id: familyId, category_id: categoryId, amount_satang: amount }));
      else check(await client.from('budgets').delete().eq('category_id', categoryId));
    },
    async updateSettings(p) {
      const row: Record<string, unknown> = {};
      if (p.familyName !== undefined) row.name = p.familyName;
      if (p.husbandRatio !== undefined) row.husband_ratio = p.husbandRatio;
      check(await client.from('families').update(row).eq('id', familyId));
    },
    async updateProfile({ nickname, avatarFile }) {
      const row: Record<string, unknown> = {};
      if (nickname) row.nickname = nickname;
      if (avatarFile) {
        const path = `${userId}/avatar-${Date.now()}.jpg`;
        check(await client.storage.from('avatars').upload(path, await compressImage(avatarFile, 256, 0.8), { contentType: 'image/jpeg', upsert: true }));
        row.avatar_url = client.storage.from('avatars').getPublicUrl(path).data.publicUrl;
      }
      check(await client.from('family_members').update(row).eq('user_id', userId));
    },
    async closeMonth(month, snapshot) {
      check(await client.from('month_closings').insert({ month, action: 'close', snapshot }));
    },
    async reopenMonth(month, reason) {
      check(await client.from('month_closings').insert({ month, action: 'reopen', reason }));
    },
    async uploadReceipt(file) {
      const path = `${familyId}/${crypto.randomUUID()}.jpg`;
      check(await client.storage.from('receipts').upload(path, await compressImage(file), { contentType: 'image/jpeg' }));
      return path;
    },
    async receiptUrl(path) {
      const data = check(await client.storage.from('receipts').createSignedUrl(path, 3600));
      return data.signedUrl;
    },
    async signOut() {
      await client.auth.signOut();
    },
  };
}
