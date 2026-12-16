import { Bar, BarChart, CartesianGrid, Cell, LabelList, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatMonthTH } from '../lib/dates';
import { formatBaht } from '../lib/money';
import type { CategoryTotal } from '../lib/reports';

// สีสามี/ภรรยา (ผ่านการตรวจแยกสีสำหรับผู้มีภาวะตาบอดสี) — มีป้ายตัวเลขกำกับเสมอ
export const ROLE_COLOR = { husband: '#3E7C63', wife: '#F08A74' };
// ลำดับสีหมวดหมู่แบบคงที่ (ไม่วนซ้ำ) หมวดที่เกิน 7 รวมเป็น "อื่น ๆ" สีเทา
const CAT_COLORS = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2'];
const OTHER = '#B5BAB7';
const AXIS = { fontSize: 11, fill: '#6B716D' };

const short = (satang: number) => {
  const b = satang / 100;
  return b >= 1000 ? `${(b / 1000).toFixed(b >= 10000 ? 0 : 1)}k` : `${Math.round(b)}`;
};
const tipStyle = { borderRadius: 12, border: 'none', boxShadow: '0 4px 16px rgba(0,0,0,.12)', fontFamily: 'inherit' };

export function CategoryDonut({ data }: { data: CategoryTotal[] }) {
  const top = data.slice(0, 7);
  const rest = data.slice(7);
  const rows = [
    ...top.map((d, i) => ({ name: `${d.category.icon} ${d.category.name}`, value: d.total, pct: d.percent, color: CAT_COLORS[i] })),
    ...(rest.length ? [{ name: '📦 หมวดอื่นรวม', value: rest.reduce((a, b) => a + b.total, 0), pct: rest.reduce((a, b) => a + b.percent, 0), color: OTHER }] : []),
  ];
  return (
    <div className="flex flex-col items-center gap-3 sm:flex-row">
      <div className="h-44 w-44 shrink-0">
        <ResponsiveContainer>
          <PieChart>
            <Pie data={rows} dataKey="value" nameKey="name" innerRadius="62%" outerRadius="100%" paddingAngle={1.5} stroke="#fff" strokeWidth={2} isAnimationActive={false}>
              {rows.map((r) => (
                <Cell key={r.name} fill={r.color} />
              ))}
            </Pie>
            <Tooltip contentStyle={tipStyle} formatter={(v) => [`${formatBaht(Number(v))} บาท`, '']} />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul className="w-full space-y-1.5 text-sm">
        {rows.map((r) => (
          <li key={r.name} className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: r.color }} />
            <span className="min-w-0 flex-1 truncate">{r.name}</span>
            <span className="tabular-nums text-ink-soft">{r.pct.toFixed(0)}%</span>
            <span className="w-24 text-right font-medium tabular-nums">{formatBaht(r.value, { compact: true })}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function PaidByBar({ husband, wife, husbandLabel, wifeLabel }: { husband: number; wife: number; husbandLabel: string; wifeLabel: string }) {
  const rows = [
    { name: husbandLabel, value: husband, color: ROLE_COLOR.husband },
    { name: wifeLabel, value: wife, color: ROLE_COLOR.wife },
  ];
  return (
    <div className="h-36">
      <ResponsiveContainer>
        <BarChart data={rows} layout="vertical" margin={{ left: 4, right: 64, top: 4, bottom: 4 }} barCategoryGap={14}>
          <XAxis type="number" hide />
          <YAxis type="category" dataKey="name" width={84} tick={{ ...AXIS, fontSize: 13, fill: '#3A3F3C' }} axisLine={false} tickLine={false} />
          <Tooltip cursor={{ fill: '#F2F7F4' }} contentStyle={tipStyle} formatter={(v) => [`${formatBaht(Number(v))} บาท`, 'จ่ายไป']} />
          <Bar dataKey="value" radius={[0, 4, 4, 0]} isAnimationActive={false}>
            {rows.map((r) => (
              <Cell key={r.name} fill={r.color} />
            ))}
            <LabelList dataKey="value" position="right" formatter={(v) => formatBaht(Number(v), { compact: true })} style={{ fontSize: 12, fill: '#3A3F3C' }} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function TrendLine({ data }: { data: Array<{ month: string; expense: number }> }) {
  const rows = data.map((d) => ({ ...d, label: formatMonthTH(d.month, true) }));
  return (
    <div className="h-48">
      <ResponsiveContainer>
        <LineChart data={rows} margin={{ left: -8, right: 12, top: 8, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="#EEF2EF" />
          <XAxis dataKey="label" tick={AXIS} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={8} />
          <YAxis tick={AXIS} axisLine={false} tickLine={false} tickFormatter={short} width={44} />
          <Tooltip contentStyle={tipStyle} cursor={{ stroke: '#C5DBCD' }} formatter={(v) => [`${formatBaht(Number(v))} บาท`, 'รายจ่ายรวม']} labelFormatter={(_, p) => (p?.[0] ? formatMonthTH((p[0].payload as { month: string }).month) : '')} />
          <Line type="monotone" dataKey="expense" stroke="#3E7C63" strokeWidth={2} dot={{ r: 3, fill: '#3E7C63' }} activeDot={{ r: 5 }} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function MonthlyBars({ data }: { data: Array<{ month: string; husband: number; wife: number }> }) {
  const rows = data.map((d) => ({ ...d, label: formatMonthTH(d.month, true) }));
  return (
    <div className="h-52">
      <ResponsiveContainer>
        <BarChart data={rows} margin={{ left: -8, right: 8, top: 8, bottom: 0 }} barGap={2}>
          <CartesianGrid vertical={false} stroke="#EEF2EF" />
          <XAxis dataKey="label" tick={AXIS} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={4} />
          <YAxis tick={AXIS} axisLine={false} tickLine={false} tickFormatter={short} width={44} />
          <Tooltip cursor={{ fill: '#F2F7F4' }} contentStyle={tipStyle} formatter={(v, n) => [`${formatBaht(Number(v))} บาท`, n === 'husband' ? '👨 สามีจ่าย' : '👩 ภรรยาจ่าย']} />
          <Bar dataKey="husband" fill={ROLE_COLOR.husband} radius={[4, 4, 0, 0]} isAnimationActive={false} />
          <Bar dataKey="wife" fill={ROLE_COLOR.wife} radius={[4, 4, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function RoleLegend({ husband, wife }: { husband: string; wife: string }) {
  return (
    <div className="flex gap-4 text-xs text-ink-soft">
      <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: ROLE_COLOR.husband }} />{husband}</span>
      <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: ROLE_COLOR.wife }} />{wife}</span>
    </div>
  );
}
