import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { createDemoRepository } from '../data/demoRepository';
import { auth, createSupabaseRepository, isSupabaseConfigured, supabase } from '../data/supabaseRepository';
import { isMonthClosed, type Repository, type Snapshot } from '../data/repository';
import type { Category, Member, Role } from '../lib/types';

type Status = 'loading' | 'login' | 'onboarding' | 'ready';
export interface Toast {
  id: number;
  text: string;
  tone?: 'ok' | 'warn' | 'error';
  action?: { label: string; run: () => void };
}

interface Ctx {
  isDemo: boolean;
  status: Status;
  repo: Repository | null;
  data: Snapshot | null;
  refresh: () => Promise<void>;
  loginDemo: (role: Role) => void;
  afterAuth: () => Promise<void>;
  logout: () => Promise<void>;
  toasts: Toast[];
  toast: (t: Omit<Toast, 'id'>) => void;
  dismiss: (id: number) => void;
  /** เรียก action ของ repo พร้อมแสดงข้อผิดพลาดเป็น toast; คืน true เมื่อสำเร็จ */
  run: (fn: () => Promise<unknown>, okText?: string) => Promise<boolean>;
  member: (r: Role) => Member | undefined;
  category: (id: string) => Category | undefined;
  closed: (month: string) => boolean;
}

const AppContext = createContext<Ctx | null>(null);
const DEMO_ROLE_KEY = 'family-money-demo-role';

export function AppProvider({ children }: { children: ReactNode }) {
  const isDemo = !isSupabaseConfigured;
  const [status, setStatus] = useState<Status>('loading');
  const [repo, setRepo] = useState<Repository | null>(null);
  const [data, setData] = useState<Snapshot | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);

  const toast = useCallback((t: Omit<Toast, 'id'>) => {
    const id = Date.now() + Math.random();
    setToasts((x) => [...x, { ...t, id }]);
    setTimeout(() => setToasts((x) => x.filter((y) => y.id !== id)), t.action ? 7000 : 3500);
  }, []);
  const dismiss = useCallback((id: number) => setToasts((x) => x.filter((y) => y.id !== id)), []);

  const start = useCallback(async (r: Repository) => {
    setRepo(r);
    setData(await r.load());
    setStatus('ready');
  }, []);

  const afterAuth = useCallback(async () => {
    if (isDemo) return;
    try {
      const { data: s } = await supabase!.auth.getSession();
      if (!s.session) return setStatus('login');
      if (!(await auth.hasFamily())) return setStatus('onboarding');
      await start(await createSupabaseRepository());
    } catch (e) {
      toast({ text: (e as Error).message, tone: 'error' });
      setStatus('login');
    }
  }, [isDemo, start, toast]);

  useEffect(() => {
    if (isDemo) {
      let saved: string | null = null;
      try {
        saved = localStorage.getItem(DEMO_ROLE_KEY);
      } catch {
        /* ignore */
      }
      if (saved === 'husband' || saved === 'wife') void start(createDemoRepository(saved));
      else setStatus('login');
      return;
    }
    void afterAuth();
    const { data: sub } = supabase!.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        setRepo(null);
        setData(null);
        setStatus('login');
      }
    });
    return () => sub.subscription.unsubscribe();
  }, [isDemo, afterAuth, start]);

  const refresh = useCallback(async () => {
    if (repo) setData(await repo.load());
  }, [repo]);

  useEffect(() => {
    if (!repo) return;
    return repo.subscribe(() => void refresh());
  }, [repo, refresh]);

  const loginDemo = useCallback(
    (role: Role) => {
      try {
        localStorage.setItem(DEMO_ROLE_KEY, role);
      } catch {
        /* ignore */
      }
      void start(createDemoRepository(role));
    },
    [start],
  );

  const logout = useCallback(async () => {
    await repo?.signOut();
    try {
      localStorage.removeItem(DEMO_ROLE_KEY);
    } catch {
      /* ignore */
    }
    setRepo(null);
    setData(null);
    setStatus('login');
  }, [repo]);

  const run = useCallback(
    async (fn: () => Promise<unknown>, okText?: string) => {
      try {
        await fn();
        await refresh();
        if (okText) toast({ text: okText, tone: 'ok' });
        return true;
      } catch (e) {
        toast({ text: (e as Error).message || 'เกิดข้อผิดพลาด', tone: 'error' });
        return false;
      }
    },
    [refresh, toast],
  );

  const value = useMemo<Ctx>(
    () => ({
      isDemo, status, repo, data, refresh, loginDemo, afterAuth, logout, toasts, toast, dismiss, run,
      member: (r) => data?.members.find((m) => m.role === r),
      category: (id) => data?.categories.find((c) => c.id === id),
      closed: (m) => (data ? isMonthClosed(data.closings, m) : false),
    }),
    [isDemo, status, repo, data, refresh, loginDemo, afterAuth, logout, toasts, toast, dismiss, run],
  );
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const c = useContext(AppContext);
  if (!c) throw new Error('useApp outside provider');
  return c;
}
/** ใช้ในหน้าที่ต้องโหลดข้อมูลแล้วเท่านั้น */
export function useData() {
  const c = useApp();
  if (!c.data || !c.repo) throw new Error('data not ready');
  return { ...c, data: c.data, repo: c.repo };
}
