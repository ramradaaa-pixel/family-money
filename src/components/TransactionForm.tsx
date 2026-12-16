import { Camera, Trash2 } from 'lucide-react';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useData } from '../context/AppContext';
import { formatDateTH, todayISO } from '../lib/dates';
import { METHOD_LABEL, ROLE_EMOJI, ROLE_LABEL } from '../lib/defaults';
import { formatBaht } from '../lib/money';
import { budgetStatuses } from '../lib/reports';
import type { Allocation, PaymentMethod, Role, Scope, Transaction, TxType } from '../lib/types';
import { validateTransaction, type FieldErrors, type TxFormInput } from '../lib/validation';
import { Button, ConfirmDialog, Field, Modal, Segmented, cx, inputCls } from './ui';

const FormCtx = createContext<{ open: (tx?: Transaction, preset?: Partial<TxFormInput>) => void } | null>(null);
export const useTxForm = () => useContext(FormCtx)!;

export function TxFormProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ tx?: Transaction; preset?: Partial<TxFormInput> } | null>(null);
  return (
    <FormCtx.Provider value={{ open: (tx, preset) => setState({ tx, preset }) }}>
      {children}
      {state && <TransactionForm tx={state.tx} preset={state.preset} onClose={() => setState(null)} />}
    </FormCtx.Provider>
  );
}

function TransactionForm({ tx, preset, onClose }: { tx?: Transaction; preset?: Partial<TxFormInput>; onClose: () => void }) {
  const { data, repo, run, closed, toast } = useData();
  const me = data.me.role;
  const readOnly = !!tx && (tx.recordedBy !== me || closed(tx.date.slice(0, 7)));
  const [f, setF] = useState<TxFormInput>(() =>
    tx
      ? { date: tx.date, type: tx.type, categoryId: tx.categoryId, description: tx.description, amountText: (tx.amount / 100).toFixed(2).replace(/\.00$/, ''), paidBy: tx.paidBy, scope: tx.scope, allocation: tx.allocation, paymentMethod: tx.paymentMethod, note: tx.note ?? '' }
      : { date: todayISO(), type: 'expense', categoryId: '', description: '', amountText: '', paidBy: me, scope: 'shared', allocation: 'ratio', paymentMethod: 'transfer', note: '', ...preset },
  );
  const [receipt, setReceipt] = useState<string | null>(tx?.receiptUrl ?? null);
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);

  const cats = data.categories.filter((c) => c.type === f.type && (!c.archived || c.id === f.categoryId)).sort((a, b) => a.sortOrder - b.sortOrder);
  const set = <K extends keyof TxFormInput>(k: K, v: TxFormInput[K]) => setF((x) => ({ ...x, [k]: v }));

  useEffect(() => {
    if (receipt) void repo.receiptUrl(receipt).then(setReceiptPreview).catch(() => setReceiptPreview(null));
    else setReceiptPreview(null);
  }, [receipt, repo]);

  const setType = (t: TxType) => setF((x) => ({ ...x, type: t, categoryId: '', scope: t === 'income' ? 'personal' : 'shared', allocation: 'ratio' }));

  async function onFile(file?: File) {
    if (!file) return;
    if (!file.type.startsWith('image/')) return toast({ text: 'กรุณาเลือกไฟล์รูปภาพ', tone: 'error' });
    setSaving(true);
    await run(async () => setReceipt(await repo.uploadReceipt(file)), 'แนบรูปใบเสร็จแล้ว');
    setSaving(false);
  }

  async function submit() {
    const { errors: e, amount } = validateTransaction(f, data.categories);
    setErrors(e);
    if (amount === null) return;
    if (closed(f.date.slice(0, 7))) return setErrors({ date: 'เดือนนี้ปิดยอดแล้ว — เปิดยอดใหม่ในหน้าสรุปยอดก่อน' });
    setSaving(true);
    const before = budgetStatuses(data.transactions, data.categories, data.budgets, f.date.slice(0, 7));
    const ok = await run(
      () =>
        repo.saveTransaction(
          { date: f.date, type: f.type, categoryId: f.categoryId, description: f.description.trim(), amount, paidBy: f.paidBy, scope: f.type === 'income' ? 'personal' : f.scope, allocation: f.scope === 'shared' ? f.allocation : 'ratio', paymentMethod: f.paymentMethod, note: f.note.trim() || null, receiptUrl: receipt },
          tx?.id,
        ),
      tx ? 'บันทึกการแก้ไขแล้ว' : 'บันทึกรายการแล้ว',
    );
    setSaving(false);
    if (!ok) return;
    // แจ้งเตือนงบประมาณ 80% / 100%
    if (f.type === 'expense') {
      const b = before.find((x) => x.category.id === f.categoryId);
      if (b) {
        const pct = ((b.spent - (tx && tx.categoryId === f.categoryId && tx.date.slice(0, 7) === f.date.slice(0, 7) ? tx.amount : 0) + amount) / b.budget) * 100;
        if (pct >= 100) toast({ text: `⚠️ หมวด "${b.category.name}" ใช้เกินงบแล้ว (${pct.toFixed(0)}%)`, tone: 'error' });
        else if (pct >= 80) toast({ text: `หมวด "${b.category.name}" ใช้ไปแล้ว ${pct.toFixed(0)}% ของงบ`, tone: 'warn' });
      }
    }
    onClose();
  }

  async function del() {
    if (!tx) return;
    const ok = await run(() => repo.deleteTransaction(tx.id));
    if (ok) {
      toast({ text: 'ลบรายการแล้ว', action: { label: 'เลิกทำ', run: () => void run(() => repo.restoreTransaction(tx.id), 'กู้คืนรายการแล้ว') } });
      onClose();
    }
  }

  const roleOpts = (['husband', 'wife'] as Role[]).map((r) => ({ value: r, label: `${ROLE_EMOJI[r]} ${ROLE_LABEL[r]}` }));

  return (
    <Modal open onClose={onClose} title={tx ? (readOnly ? 'รายละเอียดรายการ' : 'แก้ไขรายการ') : 'เพิ่มรายการ'}>
      {readOnly && (
        <div className="mb-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800">
          {tx!.recordedBy !== me ? `รายการนี้บันทึกโดย${ROLE_LABEL[tx!.recordedBy]} — ดูได้อย่างเดียว` : 'เดือนนี้ปิดยอดแล้ว — ดูได้อย่างเดียว'}
        </div>
      )}
      <fieldset disabled={readOnly || saving} className="space-y-3">
        <Segmented<TxType> value={f.type} onChange={setType} options={[{ value: 'expense', label: '💸 รายจ่าย' }, { value: 'income', label: '💵 รายรับ' }]} />

        <Field label="จำนวนเงิน (บาท)" error={errors.amountText}>
          <input inputMode="decimal" autoFocus={!tx} placeholder="0.00" value={f.amountText} onChange={(e) => set('amountText', e.target.value)} className={cx(inputCls, 'text-2xl font-semibold tabular-nums')} />
        </Field>

        <Field label="หมวดหมู่" error={errors.categoryId}>
          <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
            {cats.map((c) => (
              <button type="button" key={c.id} onClick={() => set('categoryId', c.id)} className={cx('flex flex-col items-center rounded-xl border px-1 py-2 text-xs leading-tight', f.categoryId === c.id ? 'border-sage-400 bg-sage-50 text-sage-700' : 'border-transparent bg-white text-ink-soft')}>
                <span className="text-xl">{c.icon}</span>
                <span className="mt-0.5 line-clamp-2 text-center">{c.name}</span>
              </button>
            ))}
          </div>
        </Field>

        <Field label="รายละเอียด" error={errors.description}>
          <input placeholder="เช่น ซื้อของ Lotus's" value={f.description} onChange={(e) => set('description', e.target.value)} className={inputCls} maxLength={200} />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="วันที่" error={errors.date} hint={/^\d{4}-\d{2}-\d{2}$/.test(f.date) ? formatDateTH(f.date) : undefined}>
            <input type="date" value={f.date} onChange={(e) => set('date', e.target.value)} className={inputCls} />
          </Field>
          <Field label="วิธีชำระเงิน">
            <select value={f.paymentMethod} onChange={(e) => set('paymentMethod', e.target.value as PaymentMethod)} className={inputCls}>
              {Object.entries(METHOD_LABEL).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </Field>
        </div>

        <Field label={f.type === 'income' ? 'ผู้รับเงิน' : 'ผู้จ่ายเงินจริง'} hint="ระบบคำนวณยอดจากผู้จ่ายจริง ไม่ใช่ผู้บันทึก">
          <Segmented<Role> value={f.paidBy} onChange={(v) => set('paidBy', v)} options={roleOpts} />
        </Field>

        {f.type === 'expense' && (
          <>
            <Field label="ลักษณะค่าใช้จ่าย">
              <Segmented<Scope> value={f.scope} onChange={(v) => set('scope', v)} options={[{ value: 'shared', label: '🏠 ส่วนกลาง (หารกัน)' }, { value: 'personal', label: '🙋 ส่วนตัว' }]} />
            </Field>
            {f.scope === 'shared' && (
              <Field label="ใครรับผิดชอบ" hint={`ค่าเริ่มต้นตามสัดส่วนที่ตั้งไว้ (สามี ${data.settings.husbandRatio} : ภรรยา ${100 - data.settings.husbandRatio})`}>
                <Segmented<Allocation>
                  value={f.allocation}
                  onChange={(v) => set('allocation', v)}
                  options={[
                    { value: 'ratio', label: `ตามสัดส่วน` },
                    { value: 'husband', label: '👨 100%' },
                    { value: 'wife', label: '👩 100%' },
                  ]}
                />
              </Field>
            )}
          </>
        )}

        <Field label="หมายเหตุ (ไม่บังคับ)" error={errors.note}>
          <textarea rows={2} value={f.note} onChange={(e) => set('note', e.target.value)} className={inputCls} maxLength={500} />
        </Field>

        <div>
          <span className="mb-1 block text-sm font-medium text-ink-soft">รูปใบเสร็จ</span>
          {receiptPreview ? (
            <div className="relative inline-block">
              <a href={receiptPreview} target="_blank" rel="noreferrer">
                <img src={receiptPreview} alt="ใบเสร็จ" className="h-28 rounded-xl object-cover" />
              </a>
              {!readOnly && (
                <button type="button" onClick={() => setReceipt(null)} className="absolute -right-2 -top-2 rounded-full bg-white p-1 shadow" aria-label="ลบรูป">
                  <Trash2 size={14} />
                </button>
              )}
            </div>
          ) : (
            !readOnly && (
              <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-sage-200 px-3 py-3 text-sm text-ink-soft">
                <Camera size={18} /> ถ่ายรูป / เลือกรูปใบเสร็จ
                <input type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => void onFile(e.target.files?.[0])} />
              </label>
            )
          )}
        </div>
      </fieldset>

      {!readOnly && (
        <div className="mt-4 flex gap-2">
          {tx && (
            <Button variant="danger" onClick={() => setConfirmDel(true)} aria-label="ลบรายการ">
              <Trash2 size={18} />
            </Button>
          )}
          <Button className="flex-1" onClick={() => void submit()} disabled={saving}>
            {saving ? 'กำลังบันทึก…' : 'บันทึก'}
          </Button>
        </div>
      )}
      <ConfirmDialog
        open={confirmDel}
        danger
        title="ลบรายการนี้?"
        message={<>ลบ “{tx?.description}” {tx && formatBaht(tx.amount)} บาท — สามารถกด “เลิกทำ” หรือกู้คืนได้จากหน้าตั้งค่า</>}
        confirmLabel="ลบรายการ"
        onConfirm={() => void del()}
        onClose={() => setConfirmDel(false)}
      />
    </Modal>
  );
}
