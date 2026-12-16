import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useEffect, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { formatMonthTH, shiftMonth } from '../lib/dates';
import { ROLE_EMOJI } from '../lib/defaults';
import { formatBaht } from '../lib/money';
import type { Member, Role } from '../lib/types';

export function cx(...c: Array<string | false | null | undefined>) {
  return c.filter(Boolean).join(' ');
}

export function Card({ children, className, title, action }: { children: ReactNode; className?: string; title?: ReactNode; action?: ReactNode }) {
  return (
    <section className={cx('rounded-2xl bg-white p-4 shadow-card', className)}>
      {(title || action) && (
        <div className="mb-3 flex items-center justify-between gap-2">
          {title && <h2 className="text-[15px] font-semibold text-ink">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'coral'; size?: 'sm' | 'md' };
export function Button({ variant = 'primary', size = 'md', className, ...p }: BtnProps) {
  const v = {
    primary: 'bg-sage-600 text-white hover:bg-sage-700 disabled:bg-sage-200',
    coral: 'bg-coral-500 text-white hover:bg-coral-600 disabled:opacity-50',
    secondary: 'bg-sage-50 text-sage-700 hover:bg-sage-100 disabled:opacity-50',
    ghost: 'text-ink-soft hover:bg-sage-50',
    danger: 'bg-coral-100 text-coral-600 hover:bg-coral-400 hover:text-white',
  }[variant];
  const s = size === 'sm' ? 'px-3 py-1.5 text-sm' : 'px-4 py-2.5';
  return <button className={cx('inline-flex items-center justify-center gap-1.5 rounded-xl font-medium transition disabled:cursor-not-allowed', v, s, className)} {...p} />;
}

export function Money({ satang, className, sign }: { satang: number; className?: string; sign?: boolean }) {
  return (
    <span className={cx('tabular-nums', className)}>
      {sign && satang > 0 ? '+' : ''}
      {formatBaht(satang)} <span className="text-[0.8em] font-normal opacity-70">บาท</span>
    </span>
  );
}

export function Avatar({ member, role, size = 32 }: { member?: Member; role: Role; size?: number }) {
  const bg = role === 'husband' ? 'bg-sage-100' : 'bg-coral-100';
  return member?.avatarUrl ? (
    <img src={member.avatarUrl} alt={member.nickname} className="rounded-full object-cover" style={{ width: size, height: size }} />
  ) : (
    <span className={cx('inline-flex items-center justify-center rounded-full', bg)} style={{ width: size, height: size, fontSize: size * 0.55 }}>
      {ROLE_EMOJI[role]}
    </span>
  );
}

export function MonthPicker({ value, onChange }: { value: string; onChange: (m: string) => void }) {
  return (
    <div className="flex items-center justify-between rounded-2xl bg-white px-2 py-1.5 shadow-card">
      <button aria-label="เดือนก่อน" className="rounded-xl p-2 text-sage-700 hover:bg-sage-50" onClick={() => onChange(shiftMonth(value, -1))}>
        <ChevronLeft size={20} />
      </button>
      <label className="relative cursor-pointer font-semibold">
        {formatMonthTH(value)}
        <input type="month" value={value} onChange={(e) => e.target.value && onChange(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" />
      </label>
      <button aria-label="เดือนถัดไป" className="rounded-xl p-2 text-sage-700 hover:bg-sage-50" onClick={() => onChange(shiftMonth(value, 1))}>
        <ChevronRight size={20} />
      </button>
    </div>
  );
}

export function Segmented<T extends string>({ value, onChange, options, className }: { value: T; onChange: (v: T) => void; options: Array<{ value: T; label: ReactNode }>; className?: string }) {
  return (
    <div className={cx('flex rounded-xl bg-sage-50 p-1', className)} role="radiogroup">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cx('flex-1 rounded-lg px-2 py-2 text-sm font-medium transition', value === o.value ? 'bg-white text-sage-700 shadow-sm' : 'text-ink-soft')}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Field({ label, error, children, hint }: { label: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-ink-soft">{label}</span>
      {children}
      {error ? <span className="mt-1 block text-xs text-coral-600">{error}</span> : hint ? <span className="mt-1 block text-xs text-ink-faint">{hint}</span> : null}
    </label>
  );
}
export const inputCls = 'w-full rounded-xl border border-sage-100 bg-cream/60 px-3 py-2.5 text-ink outline-none focus:border-sage-400 focus:bg-white';

export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-cream p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button aria-label="ปิด" onClick={onClose} className="rounded-full p-1.5 text-ink-soft hover:bg-sage-50">
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ConfirmDialog({ open, title, message, confirmLabel = 'ยืนยัน', danger, onConfirm, onClose }: { open: boolean; title: string; message: ReactNode; confirmLabel?: string; danger?: boolean; onConfirm: () => void; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <div className="mb-4 text-ink-soft">{message}</div>
      <div className="flex gap-2">
        <Button variant="secondary" className="flex-1" onClick={onClose}>
          ยกเลิก
        </Button>
        <Button variant={danger ? 'coral' : 'primary'} className="flex-1" onClick={() => { onConfirm(); onClose(); }}>
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="py-8 text-center text-sm text-ink-faint">{children}</div>;
}

export function Progress({ percent, level }: { percent: number; level: 'ok' | 'warn' | 'over' }) {
  const color = level === 'over' ? 'bg-coral-500' : level === 'warn' ? 'bg-amber-400' : 'bg-sage-400';
  return (
    <div className="h-2.5 w-full overflow-hidden rounded-full bg-sage-50">
      <div className={cx('h-full rounded-full transition-all', color)} style={{ width: `${Math.min(100, percent)}%` }} />
    </div>
  );
}

export function Badge({ children, tone = 'sage' }: { children: ReactNode; tone?: 'sage' | 'coral' | 'amber' | 'gray' }) {
  const t = { sage: 'bg-sage-100 text-sage-700', coral: 'bg-coral-100 text-coral-600', amber: 'bg-amber-100 text-amber-700', gray: 'bg-gray-100 text-ink-soft' }[tone];
  return <span className={cx('inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium', t)}>{children}</span>;
}
