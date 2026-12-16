import { BarChart3, FileText, Home, Plus, Settings, Wallet } from 'lucide-react';
import { NavLink, Outlet } from 'react-router-dom';
import { useApp, useData } from '../context/AppContext';
import { formatDateTH } from '../lib/dates';
import { ROLE_LABEL, SCOPE_LABEL } from '../lib/defaults';
import type { Transaction } from '../lib/types';
import { useTxForm } from './TransactionForm';
import { Avatar, Badge, Money, cx } from './ui';

export function DemoBanner() {
  const { isDemo } = useApp();
  if (!isDemo) return null;
  return (
    <div className="sticky top-0 z-40 bg-amber-100 px-3 py-1.5 text-center text-xs font-medium text-amber-900">
      🧪 โหมดสาธิต — ข้อมูลทั้งหมดเป็น<strong>ข้อมูลจำลอง</strong> เก็บในเบราว์เซอร์นี้เท่านั้น ยังไม่ได้เชื่อมต่อฐานข้อมูลจริง
    </div>
  );
}

export function Toasts() {
  const { toasts, dismiss } = useApp();
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex flex-col items-center gap-2 px-4">
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className={cx(
            'pointer-events-auto flex max-w-md items-center gap-3 rounded-2xl px-4 py-2.5 text-sm shadow-lg',
            t.tone === 'error' ? 'bg-coral-600 text-white' : t.tone === 'warn' ? 'bg-amber-400 text-amber-950' : 'bg-ink text-white',
          )}
        >
          <span>{t.text}</span>
          {t.action && (
            <button className="font-semibold underline" onClick={() => { t.action!.run(); dismiss(t.id); }}>
              {t.action.label}
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

const NAV = [
  { to: '/', label: 'หน้าหลัก', icon: Home },
  { to: '/transactions', label: 'บันทึกรายการ', icon: FileText },
  { to: '/settlement', label: 'สรุปยอด', icon: Wallet },
  { to: '/reports', label: 'รายงาน', icon: BarChart3 },
  { to: '/settings', label: 'ตั้งค่า', icon: Settings },
];

export function Layout() {
  const { data, member } = useData();
  const { open } = useTxForm();
  return (
    <div className="mx-auto min-h-screen max-w-3xl pb-28">
      <DemoBanner />
      <header className="flex items-center justify-between px-4 pb-2 pt-4">
        <div>
          <div className="text-xs text-ink-faint">Family Money | บัญชีครอบครัว</div>
          <div className="text-lg font-semibold">{data.settings.familyName}</div>
        </div>
        <div className="flex items-center gap-2 rounded-full bg-white py-1 pl-1 pr-3 shadow-card">
          <Avatar role={data.me.role} member={member(data.me.role)} size={28} />
          <span className="text-sm">{data.me.nickname}</span>
        </div>
      </header>
      <main className="space-y-4 px-4">
        <Outlet />
      </main>
      <button
        aria-label="เพิ่มรายการใหม่"
        onClick={() => open()}
        className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-[max(1.25rem,calc(50%-24rem+1.25rem))] z-40 flex h-14 w-14 items-center justify-center rounded-full bg-coral-500 text-white shadow-lg transition hover:scale-105 hover:bg-coral-600"
      >
        <Plus size={28} />
      </button>
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-sage-100 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        <div className="mx-auto flex max-w-3xl">
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => cx('flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px]', isActive ? 'text-sage-700' : 'text-ink-faint')}>
              {({ isActive }) => (
                <>
                  <span className={cx('rounded-full px-3 py-1', isActive && 'bg-sage-100')}>
                    <Icon size={20} />
                  </span>
                  {label}
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}

export function TxRow({ tx }: { tx: Transaction }) {
  const { category, member } = useData();
  const { open } = useTxForm();
  const c = category(tx.categoryId);
  const income = tx.type === 'income';
  return (
    <button onClick={() => open(tx)} className="flex w-full items-center gap-3 rounded-xl px-1 py-2.5 text-left hover:bg-sage-50">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cream text-xl">{c?.icon ?? '❔'}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{tx.description}</span>
        <span className="flex flex-wrap items-center gap-1 text-xs text-ink-faint">
          {formatDateTH(tx.date)} · จ่ายโดย{ROLE_LABEL[tx.paidBy]}
          {tx.recordedBy !== tx.paidBy && <> · บันทึกโดย{ROLE_LABEL[tx.recordedBy]}</>}
          {!income && <Badge tone={tx.scope === 'shared' ? 'sage' : 'gray'}>{SCOPE_LABEL[tx.scope]}{tx.scope === 'shared' && tx.allocation !== 'ratio' ? ` · ${ROLE_LABEL[tx.allocation]} 100%` : ''}</Badge>}
          {tx.receiptUrl && <span title="มีใบเสร็จ">🧾</span>}
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-0.5">
        <Money satang={income ? tx.amount : -tx.amount} className={cx('font-semibold', income ? 'text-sage-600' : 'text-ink')} sign />
        <Avatar role={tx.recordedBy} member={member(tx.recordedBy)} size={18} />
      </span>
    </button>
  );
}
