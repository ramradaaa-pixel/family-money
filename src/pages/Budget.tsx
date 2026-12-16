import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Card, Money, MonthPicker, Progress, cx, inputCls } from '../components/ui';
import { useData } from '../context/AppContext';
import { currentMonth } from '../lib/dates';
import { formatBaht, parseBaht, sum } from '../lib/money';
import { budgetStatuses } from '../lib/reports';

export function BudgetPage() {
  const { data, repo, run } = useData();
  const [month, setMonth] = useState(currentMonth());
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const statuses = useMemo(() => budgetStatuses(data.transactions, data.categories, data.budgets, month), [data, month]);
  const expenseCats = data.categories.filter((c) => c.type === 'expense' && !c.archived).sort((a, b) => a.sortOrder - b.sortOrder);
  const totalBudget = sum(statuses.map((s) => s.budget));
  const totalSpent = sum(statuses.map((s) => s.spent));

  function startEdit() {
    setDraft(Object.fromEntries(expenseCats.map((c) => [c.id, ((data.budgets.find((b) => b.categoryId === c.id)?.amount ?? 0) / 100 || '').toString()])));
    setEditing(true);
  }
  async function save() {
    for (const c of expenseCats) {
      const v = draft[c.id]?.trim() ? parseBaht(draft[c.id]) : 0;
      if (v === null) return void run(async () => { throw new Error(`งบของ "${c.name}" ไม่ถูกต้อง`); });
    }
    const ok = await run(async () => {
      for (const c of expenseCats) {
        const v = draft[c.id]?.trim() ? parseBaht(draft[c.id])! : 0;
        const old = data.budgets.find((b) => b.categoryId === c.id)?.amount ?? 0;
        if (v !== old) await repo.setBudget(c.id, v);
      }
    }, 'บันทึกงบประมาณแล้ว');
    if (ok) setEditing(false);
  }

  return (
    <>
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">🎯 งบประมาณรายเดือน</h1>
        <Link to="/reports" className="text-sm text-sage-700">← รายงาน</Link>
      </div>
      {!editing && <MonthPicker value={month} onChange={setMonth} />}

      {editing ? (
        <Card title="ตั้งงบประมาณต่อเดือน (บาท)">
          <div className="space-y-2">
            {expenseCats.map((c) => (
              <label key={c.id} className="flex items-center gap-2">
                <span className="flex-1 text-sm">{c.icon} {c.name}</span>
                <input inputMode="decimal" placeholder="ไม่ตั้งงบ" value={draft[c.id] ?? ''} onChange={(e) => setDraft((d) => ({ ...d, [c.id]: e.target.value }))} className={cx(inputCls, 'w-32 text-right')} />
              </label>
            ))}
          </div>
          <div className="mt-4 flex gap-2">
            <Button variant="secondary" className="flex-1" onClick={() => setEditing(false)}>ยกเลิก</Button>
            <Button className="flex-1" onClick={() => void save()}>บันทึก</Button>
          </div>
        </Card>
      ) : (
        <>
          <Card>
            <div className="flex justify-between text-sm text-ink-soft"><span>ใช้ไปแล้ว / งบรวม</span><span>{totalBudget ? ((totalSpent / totalBudget) * 100).toFixed(0) : 0}%</span></div>
            <div className="my-1 text-xl font-semibold"><Money satang={totalSpent} /> <span className="text-base font-normal text-ink-faint">/ {formatBaht(totalBudget, { compact: true })}</span></div>
            <Progress percent={totalBudget ? (totalSpent / totalBudget) * 100 : 0} level={totalSpent >= totalBudget && totalBudget ? 'over' : totalSpent >= totalBudget * 0.8 && totalBudget ? 'warn' : 'ok'} />
          </Card>
          <Card title="ตามหมวดหมู่" action={<Button size="sm" variant="secondary" onClick={startEdit}>แก้ไขงบ</Button>}>
            {statuses.length === 0 ? (
              <p className="text-sm text-ink-faint">ยังไม่ได้ตั้งงบประมาณ — กด “แก้ไขงบ” เพื่อเริ่ม</p>
            ) : (
              <ul className="space-y-4">
                {statuses.map((s) => (
                  <li key={s.category.id}>
                    <div className="mb-1 flex items-center justify-between text-sm">
                      <span className="font-medium">{s.category.icon} {s.category.name}</span>
                      <span className={cx('font-semibold', s.level === 'over' ? 'text-coral-600' : s.level === 'warn' ? 'text-amber-700' : 'text-sage-700')}>
                        {s.level === 'over' ? '🚨 ' : s.level === 'warn' ? '⚠️ ' : ''}{s.percent.toFixed(0)}%
                      </span>
                    </div>
                    <Progress percent={s.percent} level={s.level} />
                    <div className="mt-1 flex justify-between text-xs text-ink-soft">
                      <span>ใช้จริง {formatBaht(s.spent)} / งบ {formatBaht(s.budget, { compact: true })}</span>
                      <span className={s.remaining < 0 ? 'text-coral-600' : ''}>{s.remaining < 0 ? `เกินงบ ${formatBaht(-s.remaining)}` : `คงเหลือ ${formatBaht(s.remaining)}`}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </>
      )}
    </>
  );
}
