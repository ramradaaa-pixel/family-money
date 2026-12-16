import { CheckCircle2, FileDown, Lock, LockOpen, Send, Sheet, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Avatar, Badge, Button, Card, ConfirmDialog, Field, Modal, Money, MonthPicker, Segmented, inputCls } from '../components/ui';
import { otherRole } from '../data/repository';
import { useData } from '../context/AppContext';
import { currentMonth, formatDateTH, formatDateTimeTH, formatMonthTH, todayISO } from '../lib/dates';
import { ROLE_EMOJI, ROLE_LABEL } from '../lib/defaults';
import { exportExcel, exportSettlementPdf } from '../lib/export';
import { formatBaht, parseBaht } from '../lib/money';
import { totalsByCategory } from '../lib/reports';
import { STATUS_LABEL, calculateSettlement } from '../lib/settlement';
import type { Role } from '../lib/types';
import { SettlementHeadline } from './Dashboard';

export function SettlementPage() {
  const { data, repo, run, closed, member, isDemo, toast } = useData();
  const [month, setMonth] = useState(currentMonth());
  const [payOpen, setPayOpen] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const [reopenOpen, setReopenOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [delPay, setDelPay] = useState<string | null>(null);
  const isClosed = closed(month);
  const nick = (r: Role) => member(r)?.nickname ?? ROLE_LABEL[r];

  const s = useMemo(() => calculateSettlement(month, data.transactions, data.payments, data.settings.husbandRatio), [data, month]);
  const byCat = useMemo(() => totalsByCategory(data.transactions, data.categories, (t) => t.date.startsWith(month) && t.scope === 'shared'), [data, month]);
  // ยอดของแต่ละคนต่อหมวด (เหมือนตารางตัวอย่าง)
  const catRows = useMemo(
    () =>
      byCat.map((c) => {
        const list = data.transactions.filter((t) => !t.deletedAt && t.type === 'expense' && t.scope === 'shared' && t.categoryId === c.category.id && t.date.startsWith(month));
        return { c, husband: list.filter((t) => t.paidBy === 'husband').reduce((a, t) => a + t.amount, 0), wife: list.filter((t) => t.paidBy === 'wife').reduce((a, t) => a + t.amount, 0) };
      }),
    [byCat, data.transactions, month],
  );
  const payments = data.payments.filter((p) => p.month === month).sort((a, b) => a.date.localeCompare(b.date));
  const history = data.closings.filter((c) => c.month === month).sort((a, b) => b.at.localeCompare(a.at));
  const statusTone = s.status === 'paid' || s.status === 'none' ? 'sage' : s.status === 'partial' ? 'amber' : 'coral';

  async function doExport(kind: 'pdf' | 'xlsx') {
    setBusy(kind);
    try {
      if (kind === 'pdf') await exportSettlementPdf(data, s, isDemo);
      else await exportExcel(data, { month, settlement: s, isDemo });
    } catch (e) {
      toast({ text: `ส่งออกไม่สำเร็จ: ${(e as Error).message}`, tone: 'error' });
    }
    setBusy(null);
  }

  return (
    <>
      <h1 className="text-xl font-semibold">สรุปยอดสิ้นเดือน</h1>
      <MonthPicker value={month} onChange={setMonth} />

      <Card>
        <div className="mb-2 flex items-center justify-between">
          <div className="font-semibold">💰 สรุปยอดประจำเดือน{formatMonthTH(month)}</div>
          <div className="flex gap-1">
            {isClosed && <Badge tone="gray"><Lock size={12} className="mr-1" />ปิดยอดแล้ว</Badge>}
            <Badge tone={statusTone}>{STATUS_LABEL[s.status]}</Badge>
          </div>
        </div>
        <div className="space-y-1.5 text-[15px]">
          <div className="flex justify-between"><span>👨 {nick('husband')} จ่ายไป</span><Money satang={s.paid.husband} /></div>
          <div className="flex justify-between"><span>👩 {nick('wife')} จ่ายไป</span><Money satang={s.paid.wife} /></div>
          <div className="flex justify-between font-semibold"><span>🧾 ค่าใช้จ่ายส่วนกลางรวม</span><Money satang={s.sharedTotal} /></div>
        </div>
        <div className="mt-3 rounded-xl bg-sage-50 p-3 text-lg font-semibold text-sage-700">
          <SettlementHeadline s={s} nick={nick} />
        </div>
      </Card>

      <Card title="รายละเอียดการคำนวณ">
        <table className="w-full text-sm">
          <tbody className="[&_td]:py-1.5">
            <tr><td className="text-ink-soft">สัดส่วนที่ตกลงกัน</td><td className="text-right">สามี {s.husbandRatio} : ภรรยา {100 - s.husbandRatio}</td></tr>
            <tr><td className="text-ink-soft">สามีสำรองจ่าย</td><td className="text-right"><Money satang={s.paid.husband} /></td></tr>
            <tr><td className="text-ink-soft">ภรรยาสำรองจ่าย</td><td className="text-right"><Money satang={s.paid.wife} /></td></tr>
            <tr><td className="text-ink-soft">สามีควรรับผิดชอบ</td><td className="text-right"><Money satang={s.responsible.husband} /></td></tr>
            <tr><td className="text-ink-soft">ภรรยาควรรับผิดชอบ</td><td className="text-right"><Money satang={s.responsible.wife} /></td></tr>
            <tr className="border-t border-sage-50 font-semibold"><td>ยอดที่ต้องโอนคืน {s.debtor && <span className="font-normal text-ink-soft">({ROLE_LABEL[s.debtor]} → {ROLE_LABEL[s.creditor!]})</span>}</td><td className="text-right"><Money satang={s.amountDue} /></td></tr>
            <tr><td className="text-ink-soft">โอนคืนแล้ว</td><td className="text-right"><Money satang={Math.max(0, s.amountPaid)} /></td></tr>
            <tr className="font-semibold"><td>ยอดคงค้าง</td><td className="text-right text-coral-600"><Money satang={s.remaining} /></td></tr>
          </tbody>
        </table>
        <p className="mt-2 text-xs text-ink-faint">คำนวณจากค่าใช้จ่ายส่วนกลางตามผู้จ่ายเงินจริง ไม่รวมรายรับ ค่าใช้จ่ายส่วนตัว และรายการโอนคืน · ปัดเศษครึ่งขึ้นที่ระดับสตางค์ต่อรายการ</p>
      </Card>

      {catRows.length > 0 && (
        <Card title="แยกตามหมวดหมู่ (ส่วนกลาง)">
          <table className="w-full text-sm">
            <thead><tr className="text-xs text-ink-faint"><th className="py-1 text-left font-normal">หมวด</th><th className="text-right font-normal">👨 สามี</th><th className="text-right font-normal">👩 ภรรยา</th></tr></thead>
            <tbody>
              {catRows.map(({ c, husband, wife }) => (
                <tr key={c.category.id} className="border-t border-sage-50"><td className="py-1.5">{c.category.icon} {c.category.name}</td><td className="text-right tabular-nums">{formatBaht(husband, { compact: true })}</td><td className="text-right tabular-nums">{formatBaht(wife, { compact: true })}</td></tr>
              ))}
              <tr className="border-t-2 border-sage-100 font-semibold"><td className="py-1.5">รวม</td><td className="text-right tabular-nums">{formatBaht(s.paid.husband, { compact: true })}</td><td className="text-right tabular-nums">{formatBaht(s.paid.wife, { compact: true })}</td></tr>
            </tbody>
          </table>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-2">
        {!isClosed ? (
          <Button onClick={() => setConfirmClose(true)}><CheckCircle2 size={18} />ปิดยอดประจำเดือน</Button>
        ) : (
          <Button variant="secondary" onClick={() => setReopenOpen(true)}><LockOpen size={18} />เปิดยอดใหม่</Button>
        )}
        <Button variant="coral" onClick={() => setPayOpen(true)}><Send size={18} />บันทึกการโอนคืน</Button>
        <Button variant="secondary" disabled={!!busy} onClick={() => void doExport('pdf')}><FileDown size={18} />{busy === 'pdf' ? 'กำลังสร้าง…' : 'ดาวน์โหลด PDF'}</Button>
        <Button variant="secondary" disabled={!!busy} onClick={() => void doExport('xlsx')}><Sheet size={18} />{busy === 'xlsx' ? 'กำลังสร้าง…' : 'Export Excel'}</Button>
      </div>

      <Card title="ประวัติการโอนคืน">
        {payments.length === 0 ? (
          <p className="text-sm text-ink-faint">ยังไม่มีการโอนคืนสำหรับเดือนนี้</p>
        ) : (
          <ul className="divide-y divide-sage-50">
            {payments.map((p) => (
              <li key={p.id} className="flex items-center gap-3 py-2">
                <Avatar role={p.from} member={member(p.from)} size={28} />
                <div className="min-w-0 flex-1 text-sm">
                  <div>{ROLE_EMOJI[p.from]} {nick(p.from)} → {ROLE_EMOJI[p.to]} {nick(p.to)}</div>
                  <div className="text-xs text-ink-faint">{formatDateTH(p.date)}{p.note ? ` · ${p.note}` : ''}</div>
                </div>
                <Money satang={p.amount} className="font-semibold" />
                {p.recordedBy === data.me.role && (
                  <button aria-label="ลบรายการโอน" className="rounded-lg p-1.5 text-ink-faint hover:bg-coral-100 hover:text-coral-600" onClick={() => setDelPay(p.id)}>
                    <Trash2 size={16} />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      {history.length > 0 && (
        <Card title="ประวัติการปิด/เปิดยอด">
          <ul className="space-y-2 text-sm">
            {history.map((h) => (
              <li key={h.id} className="flex gap-2">
                <span>{h.action === 'close' ? '🔒' : '🔓'}</span>
                <span className="flex-1">
                  {h.action === 'close' ? 'ปิดยอด' : 'เปิดยอดใหม่'} โดย{ROLE_LABEL[h.by]}
                  {h.reason && <span className="text-ink-soft"> — เหตุผล: {h.reason}</span>}
                  <span className="block text-xs text-ink-faint">{formatDateTimeTH(h.at)}</span>
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <ConfirmDialog
        open={confirmClose}
        title={`ปิดยอด${formatMonthTH(month)}?`}
        message={<>ระบบจะบันทึกยอดสรุป ณ วันนี้ และ<strong>ล็อกรายการของเดือนนี้ไม่ให้แก้ไข</strong> หากต้องแก้ภายหลังต้อง “เปิดยอดใหม่” พร้อมระบุเหตุผล (ยังบันทึกการโอนคืนได้ตามปกติ)</>}
        confirmLabel="ปิดยอด"
        onConfirm={() => void run(() => repo.closeMonth(month, s), 'ปิดยอดประจำเดือนแล้ว')}
        onClose={() => setConfirmClose(false)}
      />
      <ConfirmDialog open={!!delPay} danger title="ลบรายการโอนนี้?" message="ยอดคงค้างจะถูกคำนวณใหม่" confirmLabel="ลบ" onConfirm={() => delPay && void run(() => repo.deletePayment(delPay), 'ลบรายการโอนแล้ว')} onClose={() => setDelPay(null)} />
      {payOpen && <PaymentModal month={month} defaultFrom={s.debtor ?? data.me.role} defaultAmount={s.remaining} onClose={() => setPayOpen(false)} />}
      {reopenOpen && <ReopenModal month={month} onClose={() => setReopenOpen(false)} />}
    </>
  );
}

function PaymentModal({ month, defaultFrom, defaultAmount, onClose }: { month: string; defaultFrom: Role; defaultAmount: number; onClose: () => void }) {
  const { repo, run, member } = useData();
  const [from, setFrom] = useState<Role>(defaultFrom);
  const [amountText, setAmountText] = useState(defaultAmount ? (defaultAmount / 100).toFixed(2) : '');
  const [date, setDate] = useState(todayISO());
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');
  async function save() {
    const amount = parseBaht(amountText);
    if (!amount || amount <= 0) return setErr('กรุณากรอกจำนวนเงินให้ถูกต้อง');
    if (await run(() => repo.addPayment({ month, from, to: otherRole(from), amount, date, note: note.trim() || null }), 'บันทึกการโอนคืนแล้ว')) onClose();
  }
  return (
    <Modal open onClose={onClose} title={`บันทึกการโอนคืน · ${formatMonthTH(month)}`}>
      <div className="space-y-3">
        <Field label="ผู้โอน">
          <Segmented<Role> value={from} onChange={setFrom} options={(['husband', 'wife'] as Role[]).map((r) => ({ value: r, label: `${ROLE_EMOJI[r]} ${member(r)?.nickname ?? ROLE_LABEL[r]} → ${ROLE_EMOJI[otherRole(r)]}` }))} />
        </Field>
        <Field label="จำนวนเงิน (บาท)" error={err} hint={defaultAmount ? `ยอดคงค้าง ${formatBaht(defaultAmount)} บาท — โอนบางส่วนได้` : undefined}>
          <input inputMode="decimal" value={amountText} onChange={(e) => setAmountText(e.target.value)} className={`${inputCls} text-xl font-semibold`} />
        </Field>
        <Field label="วันที่โอน"><input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} /></Field>
        <Field label="หมายเหตุ"><input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} className={inputCls} placeholder="เช่น โอนผ่าน PromptPay" /></Field>
        <p className="text-xs text-ink-faint">การโอนคืนเก็บแยกจากรายจ่าย จะไม่ถูกนับเป็นค่าใช้จ่ายใหม่</p>
        <Button className="w-full" onClick={() => void save()}>บันทึก</Button>
      </div>
    </Modal>
  );
}

function ReopenModal({ month, onClose }: { month: string; onClose: () => void }) {
  const { repo, run } = useData();
  const [reason, setReason] = useState('');
  return (
    <Modal open onClose={onClose} title={`เปิดยอด${formatMonthTH(month)}ใหม่`}>
      <Field label="เหตุผล (จำเป็น — จะถูกบันทึกในประวัติ)">
        <textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} className={inputCls} placeholder="เช่น ลืมบันทึกค่าน้ำ" />
      </Field>
      <Button className="mt-3 w-full" disabled={!reason.trim()} onClick={() => void run(() => repo.reopenMonth(month, reason.trim()), 'เปิดยอดใหม่แล้ว').then((ok) => ok && onClose())}>
        เปิดยอดใหม่
      </Button>
    </Modal>
  );
}
