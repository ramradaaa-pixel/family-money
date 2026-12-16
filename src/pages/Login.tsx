import { useState } from 'react';
import { Button, Card, Field, Segmented, inputCls } from '../components/ui';
import { DemoBanner } from '../components/Layout';
import { useApp } from '../context/AppContext';
import { auth } from '../data/supabaseRepository';
import type { Role } from '../lib/types';

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      <DemoBanner />
      <div className="mx-auto max-w-md px-4 py-10">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-3xl bg-sage-400 text-3xl shadow-card">🏡</div>
          <h1 className="text-2xl font-bold">Family Money</h1>
          <p className="text-ink-soft">บัญชีรายรับ-รายจ่ายครอบครัว</p>
        </div>
        {children}
      </div>
    </div>
  );
}

export function LoginPage() {
  const { isDemo, loginDemo, afterAuth, toast } = useApp();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  if (isDemo) {
    return (
      <Shell>
        <Card>
          <p className="mb-4 text-sm text-ink-soft">
            ยังไม่ได้เชื่อมต่อ Supabase — แอปจึงทำงานใน <strong>โหมดสาธิต</strong> ด้วยข้อมูลจำลอง เลือกว่าจะทดลองใช้ในฐานะใคร
            (เปิดอีกแท็บแล้วเลือกอีกบทบาทเพื่อดูการซิงก์ระหว่างกันได้)
          </p>
          <div className="grid grid-cols-2 gap-3">
            {(['husband', 'wife'] as Role[]).map((r) => (
              <button key={r} onClick={() => loginDemo(r)} className="rounded-2xl border-2 border-sage-100 bg-cream p-4 text-center transition hover:border-sage-400">
                <div className="text-4xl">{r === 'husband' ? '👨' : '👩'}</div>
                <div className="mt-1 font-semibold">{r === 'husband' ? 'เข้าใช้เป็นสามี' : 'เข้าใช้เป็นภรรยา'}</div>
              </button>
            ))}
          </div>
        </Card>
      </Shell>
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!email || password.length < 8) return toast({ text: 'กรอกอีเมล และรหัสผ่านอย่างน้อย 8 ตัวอักษร', tone: 'error' });
    setBusy(true);
    try {
      if (mode === 'signin') await auth.signIn(email, password);
      else {
        const { needsConfirm } = await auth.signUp(email, password);
        if (needsConfirm) {
          toast({ text: 'สมัครแล้ว — กรุณายืนยันอีเมลจากกล่องจดหมาย แล้วเข้าสู่ระบบ', tone: 'ok' });
          setMode('signin');
          return;
        }
      }
      await afterAuth();
    } catch (err) {
      toast({ text: (err as Error).message, tone: 'error' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Shell>
      <Card>
        <Segmented value={mode} onChange={setMode} className="mb-4" options={[{ value: 'signin', label: 'เข้าสู่ระบบ' }, { value: 'signup', label: 'สมัครสมาชิก' }]} />
        <form onSubmit={submit} className="space-y-3">
          <Field label="อีเมล">
            <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} />
          </Field>
          <Field label="รหัสผ่าน">
            <input type="password" autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} value={password} onChange={(e) => setPassword(e.target.value)} className={inputCls} />
          </Field>
          <Button className="w-full" disabled={busy}>
            {busy ? 'กำลังดำเนินการ…' : mode === 'signin' ? 'เข้าสู่ระบบ' : 'สมัครสมาชิก'}
          </Button>
          {mode === 'signin' && (
            <button type="button" className="w-full text-center text-sm text-ink-soft underline" onClick={() => email ? auth.resetPassword(email).then(() => toast({ text: 'ส่งลิงก์ตั้งรหัสผ่านใหม่ไปที่อีเมลแล้ว', tone: 'ok' }), (e) => toast({ text: e.message, tone: 'error' })) : toast({ text: 'กรอกอีเมลก่อน', tone: 'warn' })}>
              ลืมรหัสผ่าน
            </button>
          )}
        </form>
      </Card>
    </Shell>
  );
}

export function OnboardingPage() {
  const { afterAuth, toast, logout } = useApp();
  const [mode, setMode] = useState<'create' | 'join'>('create');
  const [role, setRole] = useState<Role>('husband');
  const [nickname, setNickname] = useState('');
  const [familyName, setFamilyName] = useState('ครอบครัวของเรา');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!nickname.trim()) return toast({ text: 'กรุณากรอกชื่อเล่น', tone: 'error' });
    setBusy(true);
    try {
      if (mode === 'create') await auth.createFamily(familyName, role, nickname.trim());
      else await auth.joinFamily(code, nickname.trim());
      await afterAuth();
    } catch (err) {
      toast({ text: (err as Error).message, tone: 'error' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Shell>
      <Card title="ตั้งค่าครอบครัว">
        <Segmented value={mode} onChange={setMode} className="mb-4" options={[{ value: 'create', label: 'สร้างครอบครัวใหม่' }, { value: 'join', label: 'เข้าร่วมด้วยรหัสเชิญ' }]} />
        <form onSubmit={submit} className="space-y-3">
          <Field label="ชื่อเล่นของคุณ">
            <input value={nickname} onChange={(e) => setNickname(e.target.value)} maxLength={40} className={inputCls} />
          </Field>
          {mode === 'create' ? (
            <>
              <Field label="คุณคือ">
                <Segmented value={role} onChange={setRole} options={[{ value: 'husband', label: '👨 สามี' }, { value: 'wife', label: '👩 ภรรยา' }]} />
              </Field>
              <Field label="ชื่อครอบครัว">
                <input value={familyName} onChange={(e) => setFamilyName(e.target.value)} maxLength={80} className={inputCls} />
              </Field>
              <p className="text-xs text-ink-faint">หลังสร้างแล้ว จะได้ “รหัสเชิญ” ในหน้าตั้งค่า ส่งให้คู่สมรสใช้เข้าร่วม</p>
            </>
          ) : (
            <Field label="รหัสเชิญ (8 ตัว)" hint="ระบบจะกำหนดบทบาทที่เหลือให้อัตโนมัติ">
              <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={8} className={`${inputCls} tracking-widest`} />
            </Field>
          )}
          <Button className="w-full" disabled={busy}>{busy ? 'กำลังดำเนินการ…' : 'เริ่มใช้งาน'}</Button>
          <button type="button" onClick={() => void logout()} className="w-full text-center text-sm text-ink-soft underline">ออกจากระบบ</button>
        </form>
      </Card>
    </Shell>
  );
}
