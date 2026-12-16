import { Lock, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { TxRow } from '../components/Layout';
import { Card, Empty, Money, MonthPicker, Segmented, inputCls } from '../components/ui';
import { useData } from '../context/AppContext';
import { currentMonth, formatDateTH } from '../lib/dates';
import { sum } from '../lib/money';
import type { Role, Transaction } from '../lib/types';

type TypeF = 'all' | 'expense' | 'income';
type WhoF = 'all' | Role;
type ScopeF = 'all' | 'shared' | 'personal';

export function TransactionsPage() {
  const { data, closed, member } = useData();
  const [month, setMonth] = useState(currentMonth());
  const [type, setType] = useState<TypeF>('all');
  const [who, setWho] = useState<WhoF>('all');
  const [scope, setScope] = useState<ScopeF>('all');
  const [q, setQ] = useState('');

  const list = useMemo(() => {
    const qq = q.trim().toLowerCase();
    return data.transactions
      .filter((t) => !t.deletedAt && t.date.startsWith(month))
      .filter((t) => type === 'all' || t.type === type)
      .filter((t) => who === 'all' || t.paidBy === who)
      .filter((t) => scope === 'all' || (t.type === 'expense' && t.scope === scope))
      .filter((t) => !qq || t.description.toLowerCase().includes(qq) || (t.note ?? '').toLowerCase().includes(qq))
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  }, [data.transactions, month, type, who, scope, q]);

  const groups = useMemo(() => {
    const m = new Map<string, Transaction[]>();
    for (const t of list) m.set(t.date, [...(m.get(t.date) ?? []), t]);
    return [...m.entries()];
  }, [list]);

  const income = sum(list.filter((t) => t.type === 'income').map((t) => t.amount));
  const expense = sum(list.filter((t) => t.type === 'expense').map((t) => t.amount));

  return (
    <>
      <h1 className="text-xl font-semibold">บันทึกรายการ</h1>
      <MonthPicker value={month} onChange={setMonth} />
      {closed(month) && (
        <div className="flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800">
          <Lock size={16} /> เดือนนี้ปิดยอดแล้ว — แก้ไขรายการไม่ได้จนกว่าจะเปิดยอดใหม่
        </div>
      )}
      <Card className="space-y-2">
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint" />
          <input placeholder="ค้นหารายการ" value={q} onChange={(e) => setQ(e.target.value)} className={`${inputCls} pl-9`} />
        </div>
        <Segmented<TypeF> value={type} onChange={setType} options={[{ value: 'all', label: 'ทั้งหมด' }, { value: 'expense', label: 'รายจ่าย' }, { value: 'income', label: 'รายรับ' }]} />
        <Segmented<WhoF> value={who} onChange={setWho} options={[{ value: 'all', label: 'ทุกคน' }, { value: 'husband', label: `👨 ${member('husband')?.nickname ?? 'สามี'}` }, { value: 'wife', label: `👩 ${member('wife')?.nickname ?? 'ภรรยา'}` }]} />
        <Segmented<ScopeF> value={scope} onChange={setScope} options={[{ value: 'all', label: 'ทุกลักษณะ' }, { value: 'shared', label: 'ส่วนกลาง' }, { value: 'personal', label: 'ส่วนตัว' }]} />
      </Card>
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-white p-3 shadow-card"><div className="text-xs text-ink-soft">รายรับ</div><Money satang={income} className="font-semibold text-sage-600" /></div>
        <div className="rounded-2xl bg-white p-3 shadow-card"><div className="text-xs text-ink-soft">รายจ่าย</div><Money satang={expense} className="font-semibold" /></div>
      </div>
      {groups.length === 0 ? (
        <Card><Empty>ไม่มีรายการตามเงื่อนไขที่เลือก</Empty></Card>
      ) : (
        groups.map(([date, txs]) => (
          <Card key={date} title={<span className="text-sm text-ink-soft">{formatDateTH(date)}</span>}>
            <div className="-mt-2 divide-y divide-sage-50">{txs.map((t) => <TxRow key={t.id} tx={t} />)}</div>
          </Card>
        ))
      )}
    </>
  );
}
