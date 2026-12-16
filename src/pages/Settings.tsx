import { Copy, Download, LogOut, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Avatar, Button, Card, ConfirmDialog, Field, Modal, Segmented, cx, inputCls } from '../components/ui';
import { useData } from '../context/AppContext';
import { resetDemo } from '../data/demoRepository';
import { formatDateTH, formatDateTimeTH } from '../lib/dates';
import { RATIO_PRESETS, ROLE_LABEL } from '../lib/defaults';
import { exportBackupJson, exportExcel } from '../lib/export';
import { formatBaht } from '../lib/money';
import type { Category, TxType } from '../lib/types';

export function SettingsPage() {
  const { data, repo, run, isDemo, logout, toast, member, refresh } = useData();
  const me = data.me;
  const [nickname, setNickname] = useState(me.nickname);
  const [familyName, setFamilyName] = useState(data.settings.familyName);
  const [ratio, setRatio] = useState(data.settings.husbandRatio);
  const [catType, setCatType] = useState<TxType>('expense');
  const [editCat, setEditCat] = useState<Partial<Category> | null>(null);
  const [archiveCat, setArchiveCat] = useState<Category | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const deleted = data.transactions.filter((t) => t.deletedAt).sort((a, b) => b.deletedAt!.localeCompare(a.deletedAt!));
  const cats = data.categories.filter((c) => c.type === catType && !c.archived).sort((a, b) => a.sortOrder - b.sortOrder);

  return (
    <>
      <h1 className="text-xl font-semibold">ตั้งค่า</h1>

      <Card title="โปรไฟล์ของฉัน">
        <div className="flex items-center gap-3">
          <label className="relative cursor-pointer" title="เปลี่ยนรูปโปรไฟล์">
            <Avatar role={me.role} member={member(me.role)} size={56} />
            <span className="absolute -bottom-1 -right-1 rounded-full bg-white p-1 shadow"><Pencil size={12} /></span>
            <input type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void run(() => repo.updateProfile({ avatarFile: f }), 'อัปเดตรูปโปรไฟล์แล้ว'); }} />
          </label>
          <div className="flex-1">
            <div className="text-xs text-ink-faint">บทบาท: {ROLE_LABEL[me.role]}</div>
            <div className="mt-1 flex gap-2">
              <input value={nickname} onChange={(e) => setNickname(e.target.value)} maxLength={40} className={inputCls} aria-label="ชื่อเล่น" />
              <Button size="sm" disabled={!nickname.trim() || nickname === me.nickname} onClick={() => void run(() => repo.updateProfile({ nickname: nickname.trim() }), 'บันทึกชื่อเล่นแล้ว')}>บันทึก</Button>
            </div>
          </div>
        </div>
        {data.members.filter((m) => m.role !== me.role).map((m) => (
          <div key={m.id} className="mt-3 flex items-center gap-2 border-t border-sage-50 pt-3 text-sm text-ink-soft">
            <Avatar role={m.role} member={m} size={28} /> คู่ของคุณ: {m.nickname} ({ROLE_LABEL[m.role]})
          </div>
        ))}
      </Card>

      <Card title="ครอบครัว">
        <div className="space-y-3">
          <Field label="ชื่อครอบครัว">
            <div className="flex gap-2">
              <input value={familyName} onChange={(e) => setFamilyName(e.target.value)} maxLength={80} className={inputCls} />
              <Button size="sm" disabled={!familyName.trim() || familyName === data.settings.familyName} onClick={() => void run(() => repo.updateSettings({ familyName: familyName.trim() }), 'บันทึกแล้ว')}>บันทึก</Button>
            </div>
          </Field>
          <Field label="สัดส่วนรับผิดชอบค่าใช้จ่ายส่วนกลาง (สามี : ภรรยา)" hint="มีผลกับการคำนวณทุกเดือนที่ยังไม่ปิดยอด">
            <div className="mb-2 flex flex-wrap gap-1.5">
              {RATIO_PRESETS.map((r) => (
                <button key={r} type="button" onClick={() => setRatio(r)} className={cx('rounded-full px-3 py-1 text-sm', ratio === r ? 'bg-sage-600 text-white' : 'bg-sage-50 text-sage-700')}>{r}:{100 - r}</button>
              ))}
            </div>
            <input type="range" min={0} max={100} step={5} value={ratio} onChange={(e) => setRatio(Number(e.target.value))} className="w-full accent-sage-600" aria-label="สัดส่วนสามี" />
            <div className="flex items-center justify-between">
              <span className="font-semibold">👨 {ratio}% : 👩 {100 - ratio}%</span>
              <Button size="sm" disabled={ratio === data.settings.husbandRatio} onClick={() => void run(() => repo.updateSettings({ husbandRatio: ratio }), 'บันทึกสัดส่วนแล้ว')}>บันทึก</Button>
            </div>
          </Field>
          {!isDemo && data.settings.inviteCode && data.members.length < 2 && (
            <div className="rounded-xl bg-sage-50 p-3 text-sm">
              รหัสเชิญคู่สมรส: <strong className="tracking-widest">{data.settings.inviteCode}</strong>
              <button className="ml-2 inline-flex items-center gap-1 text-sage-700" onClick={() => navigator.clipboard?.writeText(data.settings.inviteCode!).then(() => toast({ text: 'คัดลอกแล้ว', tone: 'ok' }))}><Copy size={14} />คัดลอก</button>
              <div className="mt-1 text-xs text-ink-soft">ให้อีกฝ่ายสมัครสมาชิก แล้วเลือก “เข้าร่วมด้วยรหัสเชิญ”</div>
            </div>
          )}
        </div>
      </Card>

      <Card title="หมวดหมู่" action={<Button size="sm" variant="secondary" onClick={() => setEditCat({ type: catType, icon: catType === 'expense' ? '📦' : '💵', name: '', sortOrder: cats.length })}><Plus size={16} />เพิ่ม</Button>}>
        <Segmented<TxType> value={catType} onChange={setCatType} className="mb-2" options={[{ value: 'expense', label: 'รายจ่าย' }, { value: 'income', label: 'รายรับ' }]} />
        <ul className="divide-y divide-sage-50">
          {cats.map((c) => (
            <li key={c.id} className="flex items-center gap-2 py-2">
              <span className="text-xl">{c.icon}</span>
              <span className="flex-1 text-sm">{c.name}</span>
              <button aria-label={`แก้ไข ${c.name}`} className="rounded-lg p-1.5 text-ink-faint hover:bg-sage-50" onClick={() => setEditCat(c)}><Pencil size={16} /></button>
              <button aria-label={`ลบ ${c.name}`} className="rounded-lg p-1.5 text-ink-faint hover:bg-coral-100 hover:text-coral-600" onClick={() => setArchiveCat(c)}><Trash2 size={16} /></button>
            </li>
          ))}
        </ul>
      </Card>

      <Card title={`🗑️ รายการที่ลบ (${deleted.length})`}>
        {deleted.length === 0 ? (
          <p className="text-sm text-ink-faint">ไม่มีรายการที่ถูกลบ</p>
        ) : (
          <ul className="divide-y divide-sage-50">
            {deleted.slice(0, 30).map((t) => (
              <li key={t.id} className="flex items-center gap-2 py-2 text-sm">
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{t.description} · {formatBaht(t.amount)} บาท</span>
                  <span className="text-xs text-ink-faint">{formatDateTH(t.date)} · ลบเมื่อ {formatDateTimeTH(t.deletedAt!)}</span>
                </span>
                {t.recordedBy === me.role && (
                  <Button size="sm" variant="secondary" onClick={() => void run(() => repo.restoreTransaction(t.id), 'กู้คืนแล้ว')}><RotateCcw size={14} />กู้คืน</Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="สำรองและส่งออกข้อมูล">
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={() => exportBackupJson(data, isDemo)}><Download size={16} />สำรอง (JSON)</Button>
          <Button variant="secondary" onClick={() => void exportExcel(data, { isDemo })}><Download size={16} />Excel ทั้งหมด</Button>
        </div>
        <p className="mt-2 text-xs text-ink-faint">ไฟล์สำรองรวมรายการ การโอนคืน หมวดหมู่ งบประมาณ และประวัติการปิดยอดทั้งหมด</p>
      </Card>

      {isDemo && (
        <Card title="โหมดสาธิต">
          <p className="mb-2 text-sm text-ink-soft">ข้อมูลทั้งหมดเป็นข้อมูลจำลอง เก็บในเบราว์เซอร์นี้ ดูวิธีเชื่อมต่อ Supabase ได้ใน README</p>
          <Button variant="danger" onClick={() => setConfirmReset(true)}><RotateCcw size={16} />รีเซ็ตข้อมูลจำลอง</Button>
        </Card>
      )}

      <Button variant="ghost" className="w-full" onClick={() => void logout()}><LogOut size={18} />{isDemo ? 'สลับผู้ใช้ (สามี/ภรรยา)' : 'ออกจากระบบ'}</Button>
      <p className="pb-4 text-center text-xs text-ink-faint">Family Money v1.0 · {isDemo ? 'Demo Mode' : 'เชื่อมต่อ Supabase'}</p>

      {editCat && <CategoryModal cat={editCat} onClose={() => setEditCat(null)} />}
      <ConfirmDialog open={!!archiveCat} danger title={`ลบหมวด “${archiveCat?.name}”?`} message="รายการเดิมที่ใช้หมวดนี้ยังคงอยู่และแสดงในรายงานตามปกติ แต่จะเลือกหมวดนี้กับรายการใหม่ไม่ได้" confirmLabel="ลบหมวด" onConfirm={() => archiveCat && void run(() => repo.archiveCategory(archiveCat.id), 'ลบหมวดแล้ว')} onClose={() => setArchiveCat(null)} />
      <ConfirmDialog open={confirmReset} danger title="รีเซ็ตข้อมูลจำลอง?" message="ข้อมูลที่ทดลองบันทึกในโหมดสาธิตจะหายทั้งหมด และกลับเป็นข้อมูลตัวอย่างเริ่มต้น" confirmLabel="รีเซ็ต" onConfirm={() => { resetDemo(); void refresh(); toast({ text: 'รีเซ็ตข้อมูลจำลองแล้ว', tone: 'ok' }); }} onClose={() => setConfirmReset(false)} />
    </>
  );
}

const EMOJIS = ['🍚', '🛒', '🏠', '💡', '📱', '🚗', '👶', '🐶', '🏥', '🎬', '🎁', '📦', '☕', '🍺', '👗', '💄', '📚', '🎮', '✈️', '🏋️', '💼', '🎉', '🏦', '💵', '📈', '🧾'];

function CategoryModal({ cat, onClose }: { cat: Partial<Category>; onClose: () => void }) {
  const { repo, run } = useData();
  const [name, setName] = useState(cat.name ?? '');
  const [icon, setIcon] = useState(cat.icon ?? '📦');
  return (
    <Modal open onClose={onClose} title={cat.id ? 'แก้ไขหมวดหมู่' : 'เพิ่มหมวดหมู่'}>
      <div className="space-y-3">
        <Field label="ชื่อหมวดหมู่"><input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} className={inputCls} autoFocus /></Field>
        <Field label="ไอคอน">
          <div className="grid grid-cols-8 gap-1">
            {EMOJIS.map((e) => (
              <button key={e} type="button" onClick={() => setIcon(e)} className={cx('rounded-lg py-1.5 text-xl', icon === e ? 'bg-sage-100 ring-2 ring-sage-400' : 'hover:bg-sage-50')}>{e}</button>
            ))}
          </div>
        </Field>
        <Button className="w-full" disabled={!name.trim()} onClick={() => void run(() => repo.saveCategory({ id: cat.id, type: cat.type!, name: name.trim(), icon, sortOrder: cat.sortOrder ?? 99 }), 'บันทึกหมวดหมู่แล้ว').then((ok) => ok && onClose())}>บันทึก</Button>
      </div>
    </Modal>
  );
}
