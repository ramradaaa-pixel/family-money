import { ChevronRight } from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { CategoryDonut, PaidByBar, TrendLine } from '../components/charts';
import { TxRow } from '../components/Layout';
import { Card, Empty, Money, Progress, cx } from '../components/ui';
import { useData } from '../context/AppContext';
import { currentMonth, formatMonthTH, lastMonths } from '../lib/dates';
import { ROLE_LABEL } from '../lib/defaults';
import { budgetStatuses, inMonth, summarizeMonth, totalsByCategory } from '../lib/reports';
import { calculateSettlement } from '../lib/settlement';

export function SettlementHeadline({ s, nick }: { s: ReturnType<typeof calculateSettlement>; nick: (r: 'husband' | 'wife') => string }) {
  if (s.status === 'none') return <span>✅ ไม่มียอดค้างชำระ</span>;
  if (s.status === 'paid') return <span>✅ โอนคืนครบแล้ว</span>;
  if (s.status === 'overpaid') return <span>⚠️ โอนเกินยอด <Money satang={Math.abs(s.remainingSigned)} /></span>;
  return (
    <span>
      {nick(s.debtor!)} ต้องโอนคืน {nick(s.creditor!)} <Money satang={s.remaining} />
    </span>
  );
}

export function DashboardPage() {
  const { data, member } = useData();
  const month = currentMonth();
  const nick = (r: 'husband' | 'wife') => `${ROLE_LABEL[r]} (${member(r)?.nickname ?? ''})`;
  const sum = useMemo(() => summarizeMonth(data.transactions, month), [data.transactions, month]);
  const settle = useMemo(() => calculateSettlement(month, data.transactions, data.payments, data.settings.husbandRatio), [data, month]);
  const cats = useMemo(() => totalsByCategory(data.transactions, data.categories, (t) => inMonth(t, month)), [data, month]);
  const trend = useMemo(() => lastMonths(month, 12).map((m) => ({ month: m, expense: summarizeMonth(data.transactions, m).expense })), [data.transactions, month]);
  const budgets = useMemo(() => budgetStatuses(data.transactions, data.categories, data.budgets, month), [data, month]);
  const alerts = budgets.filter((b) => b.level !== 'ok');
  const recent = useMemo(() => data.transactions.filter((t) => !t.deletedAt).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)).slice(0, 10), [data.transactions]);

  const tiles = [
    { icon: '💵', label: 'รายรับรวมครอบครัว', value: sum.income, tone: 'text-sage-600' },
    { icon: '💸', label: 'รายจ่ายรวมครอบครัว', value: sum.expense },
    { icon: '🏠', label: 'ค่าใช้จ่ายส่วนกลาง', value: sum.shared },
    { icon: '👨', label: 'สามีจ่าย (ส่วนกลาง)', value: settle.paid.husband },
    { icon: '👩', label: 'ภรรยาจ่าย (ส่วนกลาง)', value: settle.paid.wife },
  ];

  return (
    <>
      <div className="text-sm text-ink-soft">ภาพรวมเดือน{formatMonthTH(month)}</div>

      <Link to="/settlement" className="block rounded-2xl bg-sage-600 p-4 text-white shadow-card">
        <div className="flex items-center justify-between text-sm opacity-90">
          <span>💰 ยอดที่ต้องโอนคืนกัน</span>
          <ChevronRight size={18} />
        </div>
        <div className="mt-1 text-xl font-semibold">
          <SettlementHeadline s={settle} nick={(r) => member(r)?.nickname ?? ROLE_LABEL[r]} />
        </div>
        <div className="mt-1 text-xs opacity-80">สัดส่วน สามี {data.settings.husbandRatio} : ภรรยา {100 - data.settings.husbandRatio}</div>
      </Link>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {tiles.map((t, i) => (
          <div key={t.label} className={cx('rounded-2xl bg-white p-3 shadow-card', i === tiles.length - 1 && 'col-span-2 sm:col-span-1')}>
            <div className="text-xs text-ink-soft">{t.icon} {t.label}</div>
            <Money satang={t.value} className={cx('mt-1 block text-lg font-semibold', t.tone)} />
          </div>
        ))}
      </div>

      {alerts.length > 0 && (
        <Card title="⚠️ แจ้งเตือนงบประมาณ" action={<Link to="/budget" className="text-sm text-sage-700">ดูทั้งหมด</Link>}>
          <div className="space-y-2.5">
            {alerts.map((b) => (
              <div key={b.category.id}>
                <div className="mb-1 flex justify-between text-sm">
                  <span>{b.category.icon} {b.category.name}</span>
                  <span className={b.level === 'over' ? 'font-semibold text-coral-600' : 'text-amber-700'}>{b.percent.toFixed(0)}% {b.level === 'over' ? 'เกินงบ' : 'ใกล้เต็มงบ'}</span>
                </div>
                <Progress percent={b.percent} level={b.level} />
              </div>
            ))}
          </div>
        </Card>
      )}

      <Card title="สัดส่วนค่าใช้จ่ายตามหมวดหมู่">{cats.length ? <CategoryDonut data={cats} /> : <Empty>ยังไม่มีรายจ่ายเดือนนี้</Empty>}</Card>

      <Card title="ใครจ่ายค่าใช้จ่ายส่วนกลางไปเท่าไร">
        <PaidByBar husband={settle.paid.husband} wife={settle.paid.wife} husbandLabel={`👨 ${member('husband')?.nickname ?? 'สามี'}`} wifeLabel={`👩 ${member('wife')?.nickname ?? 'ภรรยา'}`} />
        <div className="mt-1 text-xs text-ink-faint">ควรรับผิดชอบ: {nick('husband')} <Money satang={settle.responsible.husband} /> · {nick('wife')} <Money satang={settle.responsible.wife} /></div>
      </Card>

      <Card title="แนวโน้มรายจ่ายย้อนหลัง 12 เดือน">
        <TrendLine data={trend} />
      </Card>

      <Card title="รายการล่าสุด" action={<Link to="/transactions" className="text-sm text-sage-700">ดูทั้งหมด</Link>}>
        {recent.length ? <div className="divide-y divide-sage-50">{recent.map((t) => <TxRow key={t.id} tx={t} />)}</div> : <Empty>ยังไม่มีรายการ กดปุ่ม + เพื่อเริ่มบันทึก</Empty>}
      </Card>
    </>
  );
}
