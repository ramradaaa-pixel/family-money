import { ChevronLeft, ChevronRight, TrendingDown, TrendingUp } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CategoryDonut, MonthlyBars, RoleLegend, TrendLine } from '../components/charts';
import { Card, Empty, Money, MonthPicker, Segmented, cx } from '../components/ui';
import { useData } from '../context/AppContext';
import { currentMonth, formatMonthTH, lastMonths, shiftMonth, toBE } from '../lib/dates';
import { formatBaht } from '../lib/money';
import { compare, inMonth, inYear, summarizeMonth, summarizeYear, totalsByCategory, type Comparison } from '../lib/reports';

type Tab = 'monthly' | 'category' | 'compare' | 'yearly';

export function ReportsPage() {
  const [tab, setTab] = useState<Tab>('monthly');
  return (
    <>
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">รายงาน</h1>
        <Link to="/budget" className="rounded-xl bg-white px-3 py-1.5 text-sm text-sage-700 shadow-card">🎯 งบประมาณ</Link>
      </div>
      <Segmented<Tab> value={tab} onChange={setTab} options={[{ value: 'monthly', label: 'รายเดือน' }, { value: 'category', label: 'หมวดหมู่' }, { value: 'compare', label: 'เปรียบเทียบ' }, { value: 'yearly', label: 'รายปี' }]} />
      {tab === 'monthly' && <Monthly />}
      {tab === 'category' && <ByCategory />}
      {tab === 'compare' && <Compare />}
      {tab === 'yearly' && <Yearly />}
    </>
  );
}

function Monthly() {
  const { data, member } = useData();
  const months = useMemo(() => lastMonths(currentMonth(), 12).map((m) => summarizeMonth(data.transactions, m)), [data.transactions]);
  return (
    <>
      <Card title="ใครจ่ายเท่าไร ย้อนหลัง 12 เดือน" action={<RoleLegend husband={`👨 ${member('husband')?.nickname ?? 'สามี'}`} wife={`👩 ${member('wife')?.nickname ?? 'ภรรยา'}`} />}>
        <MonthlyBars data={months.map((m) => ({ month: m.month, husband: m.paid.husband, wife: m.paid.wife }))} />
      </Card>
      <Card title="สรุปรายเดือน">
        <div className="-mx-1 overflow-x-auto">
          <table className="w-full min-w-[420px] text-sm">
            <thead>
              <tr className="text-xs text-ink-faint"><th className="px-1 py-1 text-left font-normal">เดือน</th><th className="text-right font-normal">ค่าใช้จ่ายรวม</th><th className="text-right font-normal">ส่วนกลาง</th><th className="text-right font-normal">👨 สามีจ่าย</th><th className="px-1 text-right font-normal">👩 ภรรยาจ่าย</th></tr>
            </thead>
            <tbody>
              {[...months].reverse().map((m) => (
                <tr key={m.month} className="border-t border-sage-50 tabular-nums">
                  <td className="px-1 py-2">{formatMonthTH(m.month, true)}</td>
                  <td className="text-right font-medium">{formatBaht(m.expense, { compact: true })}</td>
                  <td className="text-right">{formatBaht(m.shared, { compact: true })}</td>
                  <td className="text-right">{formatBaht(m.paid.husband, { compact: true })}</td>
                  <td className="px-1 text-right">{formatBaht(m.paid.wife, { compact: true })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}

function ByCategory() {
  const { data } = useData();
  const [period, setPeriod] = useState<'month' | 'year'>('month');
  const [month, setMonth] = useState(currentMonth());
  const year = Number(month.slice(0, 4));
  const cats = useMemo(() => totalsByCategory(data.transactions, data.categories, (t) => (period === 'month' ? inMonth(t, month) : inYear(t, year))), [data, period, month, year]);
  return (
    <>
      <Segmented value={period} onChange={setPeriod} options={[{ value: 'month', label: 'รายเดือน' }, { value: 'year', label: 'ทั้งปี' }]} />
      {period === 'month' ? <MonthPicker value={month} onChange={setMonth} /> : <YearPicker year={year} onChange={(y) => setMonth(`${y}${month.slice(4)}`)} />}
      <Card title="ค่าใช้จ่ายตามหมวดหมู่">
        {cats.length ? (
          <>
            <CategoryDonut data={cats} />
            <ul className="mt-4 space-y-2 border-t border-sage-50 pt-3 text-sm">
              {cats.map((c) => (
                <li key={c.category.id}>
                  <div className="flex justify-between"><span>{c.category.icon} {c.category.name}</span><Money satang={c.total} className="font-medium" /></div>
                  <div className="mt-1 h-1.5 rounded-full bg-sage-50"><div className="h-full rounded-full bg-sage-400" style={{ width: `${c.percent}%` }} /></div>
                </li>
              ))}
            </ul>
          </>
        ) : <Empty>ไม่มีรายจ่ายในช่วงนี้</Empty>}
      </Card>
    </>
  );
}

function Delta({ c, label }: { c: Comparison; label: string }) {
  const up = c.diff > 0;
  return (
    <div className="rounded-2xl bg-white p-4 shadow-card">
      <div className="text-sm text-ink-soft">{label}</div>
      <Money satang={c.current} className="mt-1 block text-xl font-semibold" />
      <div className={cx('mt-1 flex items-center gap-1 text-sm', c.diff === 0 ? 'text-ink-soft' : up ? 'text-coral-600' : 'text-sage-600')}>
        {c.diff !== 0 && (up ? <TrendingUp size={16} /> : <TrendingDown size={16} />)}
        {c.diff === 0 ? 'เท่าเดิม' : `${up ? 'เพิ่มขึ้น' : 'ลดลง'} ${formatBaht(Math.abs(c.diff))} บาท`}
        {c.percent !== null && c.diff !== 0 && ` (${Math.abs(c.percent).toFixed(1)}%)`}
      </div>
      <div className="text-xs text-ink-faint">เดือนก่อน <Money satang={c.previous} /></div>
    </div>
  );
}

function Compare() {
  const { data } = useData();
  const [month, setMonth] = useState(currentMonth());
  const cur = summarizeMonth(data.transactions, month);
  const prev = summarizeMonth(data.transactions, shiftMonth(month, -1));
  const curCats = totalsByCategory(data.transactions, data.categories, (t) => inMonth(t, month));
  const prevCats = totalsByCategory(data.transactions, data.categories, (t) => inMonth(t, shiftMonth(month, -1)));
  const ids = [...new Set([...curCats, ...prevCats].map((c) => c.category.id))];
  const rows = ids
    .map((id) => {
      const a = curCats.find((c) => c.category.id === id);
      const b = prevCats.find((c) => c.category.id === id);
      return { cat: (a ?? b)!.category, cmp: compare(a?.total ?? 0, b?.total ?? 0) };
    })
    .sort((x, y) => Math.abs(y.cmp.diff) - Math.abs(x.cmp.diff));
  return (
    <>
      <MonthPicker value={month} onChange={setMonth} />
      <p className="text-sm text-ink-soft">{formatMonthTH(month)} เทียบกับ {formatMonthTH(shiftMonth(month, -1))}</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <Delta label="💸 รายจ่ายรวม" c={compare(cur.expense, prev.expense)} />
        <Delta label="🏠 ส่วนกลาง" c={compare(cur.shared, prev.shared)} />
        <Delta label="💵 รายรับรวม" c={compare(cur.income, prev.income)} />
      </div>
      <Card title="เปลี่ยนแปลงตามหมวดหมู่">
        {rows.length ? (
          <table className="w-full text-sm">
            <tbody>
              {rows.map(({ cat, cmp }) => (
                <tr key={cat.id} className="border-t border-sage-50 first:border-0">
                  <td className="py-2">{cat.icon} {cat.name}</td>
                  <td className="text-right tabular-nums">{formatBaht(cmp.current, { compact: true })}</td>
                  <td className={cx('w-28 text-right tabular-nums', cmp.diff > 0 ? 'text-coral-600' : cmp.diff < 0 ? 'text-sage-600' : 'text-ink-faint')}>
                    {cmp.diff > 0 ? '▲' : cmp.diff < 0 ? '▼' : ''} {formatBaht(Math.abs(cmp.diff), { compact: true })}
                    {cmp.percent !== null && cmp.diff !== 0 && <span className="block text-xs">{Math.abs(cmp.percent).toFixed(0)}%</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <Empty>ไม่มีข้อมูล</Empty>}
      </Card>
    </>
  );
}

function YearPicker({ year, onChange }: { year: number; onChange: (y: number) => void }) {
  return (
    <div className="flex items-center justify-between rounded-2xl bg-white px-2 py-1.5 shadow-card">
      <button aria-label="ปีก่อน" className="rounded-xl p-2 text-sage-700 hover:bg-sage-50" onClick={() => onChange(year - 1)}><ChevronLeft size={20} /></button>
      <span className="font-semibold">ปี พ.ศ. {toBE(year)}</span>
      <button aria-label="ปีถัดไป" className="rounded-xl p-2 text-sage-700 hover:bg-sage-50" onClick={() => onChange(year + 1)}><ChevronRight size={20} /></button>
    </div>
  );
}

function Yearly() {
  const { data, member } = useData();
  const [year, setYear] = useState(Number(currentMonth().slice(0, 4)));
  const y = useMemo(() => summarizeYear(data.transactions, data.categories, year), [data, year]);
  const prev = useMemo(() => summarizeYear(data.transactions, data.categories, year - 1), [data, year]);
  const food = totalsByCategory(data.transactions, data.categories, (t) => inYear(t, year)).find((c) => c.category.id === 'exp-food' || c.category.name.startsWith('อาหาร'));
  const yoy = compare(y.expense, prev.expense);
  const stat = (label: string, v: number, sub?: string) => (
    <div className="rounded-2xl bg-white p-3 shadow-card">
      <div className="text-xs text-ink-soft">{label}</div>
      <Money satang={v} className="mt-1 block text-lg font-semibold" />
      {sub && <div className="text-xs text-ink-faint">{sub}</div>}
    </div>
  );
  return (
    <>
      <YearPicker year={year} onChange={setYear} />
      {y.monthsWithData === 0 ? (
        <Card><Empty>ยังไม่มีข้อมูลของปีนี้</Empty></Card>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {stat('💵 รายรับรวมทั้งปี', y.income)}
            {stat('💸 รายจ่ายรวมทั้งปี', y.expense)}
            {stat('🏠 ส่วนกลางทั้งปี', y.shared)}
            {stat(`👨 ส่วนตัว ${member('husband')?.nickname ?? 'สามี'}`, y.personal.husband)}
            {stat(`👩 ส่วนตัว ${member('wife')?.nickname ?? 'ภรรยา'}`, y.personal.wife)}
            {stat('📅 เฉลี่ยต่อเดือน', y.avgPerMonth, `จาก ${y.monthsWithData} เดือนที่มีข้อมูล`)}
          </div>
          <Card title="คำถามสำคัญของปีนี้">
            <ul className="space-y-2.5 text-sm">
              <li className="flex justify-between gap-2"><span>ครอบครัวใช้เงินทั้งหมด</span><Money satang={y.expense} className="font-semibold" /></li>
              {y.topMonth && <li className="flex justify-between gap-2"><span>เดือนที่ใช้เงินมากที่สุด</span><span className="font-semibold">{formatMonthTH(y.topMonth.month)} (<Money satang={y.topMonth.expense} />)</span></li>}
              {y.topCategory && <li className="flex justify-between gap-2"><span>หมวดที่ใช้เงินมากที่สุด</span><span className="font-semibold">{y.topCategory.category.icon} {y.topCategory.category.name}</span></li>}
              {food && <li className="flex justify-between gap-2"><span>ค่าอาหารเฉลี่ยต่อเดือน</span><Money satang={Math.round(food.total / y.monthsWithData)} className="font-semibold" /></li>}
              <li className="flex justify-between gap-2">
                <span>เทียบกับปี {toBE(year - 1)}</span>
                <span className={cx('font-semibold', prev.expense === 0 ? 'text-ink-faint' : yoy.diff > 0 ? 'text-coral-600' : 'text-sage-600')}>
                  {prev.expense === 0 ? 'ไม่มีข้อมูลปีก่อน' : `${yoy.diff > 0 ? 'เพิ่มขึ้น' : 'ลดลง'} ${formatBaht(Math.abs(yoy.diff), { compact: true })} บาท (${Math.abs(yoy.percent!).toFixed(1)}%)`}
                </span>
              </li>
              <li className="flex justify-between gap-2"><span>👨 สามีสำรองจ่ายส่วนกลาง</span><Money satang={y.sharedPaid.husband} className="font-semibold" /></li>
              <li className="flex justify-between gap-2"><span>👩 ภรรยาสำรองจ่ายส่วนกลาง</span><Money satang={y.sharedPaid.wife} className="font-semibold" /></li>
            </ul>
          </Card>
          <Card title={`รายจ่ายรายเดือน ปี ${toBE(year)}`}>
            <TrendLine data={y.months.map((m) => ({ month: m.month, expense: m.expense }))} />
          </Card>
        </>
      )}
    </>
  );
}
