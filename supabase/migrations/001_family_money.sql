-- =====================================================================
-- Family Money | บัญชีครอบครัว — Supabase schema + RLS
-- รันไฟล์นี้ทั้งไฟล์ใน Supabase Dashboard → SQL Editor (รันครั้งเดียว)
-- จำนวนเงินเก็บเป็น "สตางค์" (bigint) เพื่อความแม่นยำ 2 ตำแหน่งทศนิยม
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- ตารางหลัก ----------
create table public.families (
  id            uuid primary key default gen_random_uuid(),
  name          text not null default 'ครอบครัวของเรา' check (char_length(name) between 1 and 80),
  husband_ratio int  not null default 50 check (husband_ratio between 0 and 100),
  invite_code   text not null unique default upper(substr(encode(gen_random_bytes(6), 'hex'), 1, 8)),
  created_at    timestamptz not null default now()
);

create table public.family_members (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  family_id  uuid not null references public.families(id) on delete cascade,
  role       text not null check (role in ('husband', 'wife')),
  nickname   text not null check (char_length(nickname) between 1 and 40),
  avatar_url text,
  created_at timestamptz not null default now(),
  unique (family_id, role) -- ครอบครัวละ 1 สามี + 1 ภรรยา
);

create table public.categories (
  id         uuid primary key default gen_random_uuid(),
  family_id  uuid not null references public.families(id) on delete cascade,
  type       text not null check (type in ('income', 'expense')),
  name       text not null check (char_length(name) between 1 and 60),
  icon       text not null default '📦',
  sort_order int  not null default 0,
  archived   boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.transactions (
  id               uuid primary key default gen_random_uuid(),
  family_id        uuid not null references public.families(id) on delete cascade,
  date             date not null,
  type             text not null check (type in ('income', 'expense')),
  category_id      uuid not null references public.categories(id),
  description      text not null check (char_length(description) between 1 and 200),
  amount_satang    bigint not null check (amount_satang > 0 and amount_satang <= 10000000000),
  recorded_by      text not null check (recorded_by in ('husband', 'wife')),
  recorded_by_user uuid not null default auth.uid() references auth.users(id),
  paid_by          text not null check (paid_by in ('husband', 'wife')),
  scope            text not null default 'shared' check (scope in ('shared', 'personal')),
  allocation       text not null default 'ratio' check (allocation in ('ratio', 'husband', 'wife')),
  payment_method   text not null default 'cash' check (payment_method in ('cash', 'transfer', 'credit_card')),
  note             text check (char_length(note) <= 500),
  receipt_path     text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  deleted_at       timestamptz -- soft delete (กู้คืนได้)
);
create index transactions_family_date_idx on public.transactions (family_id, date desc);

-- การโอนเงินคืน — แยกจาก transactions จึงไม่ถูกนับเป็นค่าใช้จ่ายใหม่
create table public.settlement_payments (
  id            uuid primary key default gen_random_uuid(),
  family_id     uuid not null references public.families(id) on delete cascade,
  month         text not null check (month ~ '^\d{4}-\d{2}$'),
  from_role     text not null check (from_role in ('husband', 'wife')),
  to_role       text not null check (to_role in ('husband', 'wife') and to_role <> from_role),
  amount_satang bigint not null check (amount_satang > 0),
  paid_on       date not null default current_date,
  note          text check (char_length(note) <= 300),
  recorded_by   text not null check (recorded_by in ('husband', 'wife')),
  created_at    timestamptz not null default now()
);
create index settlement_payments_family_month_idx on public.settlement_payments (family_id, month);

create table public.budgets (
  family_id     uuid not null references public.families(id) on delete cascade,
  category_id   uuid not null references public.categories(id) on delete cascade,
  amount_satang bigint not null check (amount_satang >= 0),
  primary key (family_id, category_id)
);

-- ประวัติปิดยอด/เปิดยอด (append-only)
create table public.month_closings (
  id        uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  month     text not null check (month ~ '^\d{4}-\d{2}$'),
  action    text not null check (action in ('close', 'reopen')),
  by_role   text not null check (by_role in ('husband', 'wife')),
  by_user   uuid not null default auth.uid(),
  at        timestamptz not null default now(),
  reason    text,
  snapshot  jsonb,
  check (action = 'close' or char_length(coalesce(reason, '')) > 0) -- เปิดยอดใหม่ต้องระบุเหตุผล
);
create index month_closings_family_month_idx on public.month_closings (family_id, month, at desc);

-- บันทึกการเปลี่ยนแปลงรายการ (audit trail)
create table public.audit_log (
  id         bigint generated always as identity primary key,
  family_id  uuid not null,
  table_name text not null,
  record_id  uuid not null,
  action     text not null,
  by_user    uuid default auth.uid(),
  at         timestamptz not null default now(),
  old_data   jsonb,
  new_data   jsonb
);

-- ---------- ฟังก์ชันช่วย (security definer เพื่อใช้ใน RLS โดยไม่วนซ้ำ) ----------
create or replace function public.my_family_id() returns uuid
language sql stable security definer set search_path = public as $$
  select family_id from public.family_members where user_id = auth.uid()
$$;

create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.family_members where user_id = auth.uid()
$$;

create or replace function public.is_month_closed(p_family uuid, p_month text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((
    select action = 'close' from public.month_closings
    where family_id = p_family and month = p_month
    order by at desc limit 1
  ), false)
$$;

-- ---------- Trigger: ป้องกันแก้ไขรายการในเดือนที่ปิดยอดแล้ว + บังคับค่าที่ระบบกำหนด ----------
create or replace function public.tx_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.family_id := public.my_family_id();
    new.recorded_by := public.my_role();
    new.recorded_by_user := auth.uid();
    new.created_at := now();
  else
    -- ห้ามย้ายครอบครัว/เปลี่ยนผู้บันทึก
    new.family_id := old.family_id;
    new.recorded_by := old.recorded_by;
    new.recorded_by_user := old.recorded_by_user;
    new.created_at := old.created_at;
    if public.is_month_closed(old.family_id, to_char(old.date, 'YYYY-MM')) then
      raise exception 'เดือน % ปิดยอดแล้ว ต้องเปิดยอดใหม่ก่อนแก้ไข', to_char(old.date, 'YYYY-MM') using errcode = 'P0001';
    end if;
  end if;
  if public.is_month_closed(new.family_id, to_char(new.date, 'YYYY-MM')) then
    raise exception 'เดือน % ปิดยอดแล้ว ต้องเปิดยอดใหม่ก่อนเพิ่ม/แก้ไขรายการ', to_char(new.date, 'YYYY-MM') using errcode = 'P0001';
  end if;
  -- หมวดหมู่ต้องเป็นของครอบครัวเดียวกันและประเภทตรงกัน
  if not exists (select 1 from public.categories c where c.id = new.category_id and c.family_id = new.family_id and c.type = new.type) then
    raise exception 'หมวดหมู่ไม่ถูกต้อง' using errcode = 'P0001';
  end if;
  new.updated_at := now();
  return new;
end $$;

create trigger transactions_guard before insert or update on public.transactions
for each row execute function public.tx_guard();

create or replace function public.tx_audit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.audit_log (family_id, table_name, record_id, action, old_data, new_data)
  values (coalesce(new.family_id, old.family_id), tg_table_name, coalesce(new.id, old.id), tg_op,
          case when tg_op <> 'INSERT' then to_jsonb(old) end,
          case when tg_op <> 'DELETE' then to_jsonb(new) end);
  return coalesce(new, old);
end $$;

create trigger transactions_audit after insert or update or delete on public.transactions
for each row execute function public.tx_audit();
create trigger payments_audit after insert or update or delete on public.settlement_payments
for each row execute function public.tx_audit();

-- บังคับ family_id / ผู้บันทึกในตารางอื่น ๆ
create or replace function public.set_family_fields() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.family_id := public.my_family_id();
  if tg_table_name = 'settlement_payments' then new.recorded_by := public.my_role(); end if;
  if tg_table_name = 'month_closings' then new.by_role := public.my_role(); new.by_user := auth.uid(); new.at := now(); end if;
  return new;
end $$;

create trigger payments_family before insert on public.settlement_payments for each row execute function public.set_family_fields();
create trigger closings_family before insert on public.month_closings for each row execute function public.set_family_fields();
create trigger categories_family before insert on public.categories for each row execute function public.set_family_fields();
create trigger budgets_family before insert on public.budgets for each row execute function public.set_family_fields();

-- ---------- RPC: สร้าง/เข้าร่วมครอบครัว ----------
create or replace function public.create_family(p_name text, p_role text, p_nickname text) returns public.families
language plpgsql security definer set search_path = public as $$
declare f public.families;
begin
  if auth.uid() is null then raise exception 'ต้องเข้าสู่ระบบก่อน'; end if;
  if exists (select 1 from public.family_members where user_id = auth.uid()) then
    raise exception 'บัญชีนี้อยู่ในครอบครัวแล้ว';
  end if;
  insert into public.families (name) values (coalesce(nullif(trim(p_name), ''), 'ครอบครัวของเรา')) returning * into f;
  insert into public.family_members (user_id, family_id, role, nickname) values (auth.uid(), f.id, p_role, p_nickname);
  insert into public.categories (family_id, type, icon, name, sort_order)
  select f.id, t, i, n, o from (values
    ('expense','🍚','อาหารและเครื่องดื่ม',0), ('expense','🛒','ของใช้ในบ้าน',1), ('expense','🏠','ค่าบ้าน / ค่าส่วนกลาง',2),
    ('expense','💡','ค่าน้ำ / ค่าไฟ',3), ('expense','📱','ค่าโทรศัพท์ / อินเทอร์เน็ต',4), ('expense','🚗','ค่าน้ำมัน / ค่าเดินทาง',5),
    ('expense','👶','ค่าใช้จ่ายบุตร',6), ('expense','🐶','สัตว์เลี้ยง',7), ('expense','🏥','ค่ารักษาพยาบาล',8),
    ('expense','🎬','ท่องเที่ยว / บันเทิง',9), ('expense','🎁','ของขวัญ / เทศกาล',10), ('expense','📦','อื่น ๆ',11),
    ('income','💼','เงินเดือน',0), ('income','🎉','โบนัส',1), ('income','💡','รายได้เสริม',2),
    ('income','🏦','ดอกเบี้ย',3), ('income','💵','รายรับอื่น ๆ',4)
  ) as v(t, i, n, o);
  return f;
end $$;

create or replace function public.join_family(p_invite_code text, p_nickname text) returns public.families
language plpgsql security definer set search_path = public as $$
declare f public.families; taken text; free_role text;
begin
  if auth.uid() is null then raise exception 'ต้องเข้าสู่ระบบก่อน'; end if;
  if exists (select 1 from public.family_members where user_id = auth.uid()) then
    raise exception 'บัญชีนี้อยู่ในครอบครัวแล้ว';
  end if;
  select * into f from public.families where invite_code = upper(trim(p_invite_code));
  if f.id is null then raise exception 'รหัสเชิญไม่ถูกต้อง'; end if;
  select array_to_string(array_agg(role), ',') into taken from public.family_members where family_id = f.id;
  if taken is null then raise exception 'ครอบครัวนี้ยังไม่มีสมาชิก'; end if;
  if taken like '%,%' then raise exception 'ครอบครัวนี้มีสมาชิกครบ 2 คนแล้ว'; end if;
  free_role := case when taken = 'husband' then 'wife' else 'husband' end;
  insert into public.family_members (user_id, family_id, role, nickname) values (auth.uid(), f.id, free_role, p_nickname);
  return f;
end $$;

revoke all on function public.create_family(text, text, text) from anon;
revoke all on function public.join_family(text, text) from anon;

-- ---------- Row Level Security ----------
alter table public.families            enable row level security;
alter table public.family_members      enable row level security;
alter table public.categories          enable row level security;
alter table public.transactions        enable row level security;
alter table public.settlement_payments enable row level security;
alter table public.budgets             enable row level security;
alter table public.month_closings      enable row level security;
alter table public.audit_log           enable row level security;

-- families: เห็น/แก้ได้เฉพาะครอบครัวตัวเอง (สร้างผ่าน RPC เท่านั้น)
create policy families_select on public.families for select using (id = public.my_family_id());
create policy families_update on public.families for update using (id = public.my_family_id()) with check (id = public.my_family_id());

-- members: เห็นสมาชิกครอบครัวเดียวกัน แก้ได้เฉพาะโปรไฟล์ตัวเอง
create policy members_select on public.family_members for select using (family_id = public.my_family_id());
create policy members_update on public.family_members for update using (user_id = auth.uid())
  with check (user_id = auth.uid() and family_id = public.my_family_id() and role = public.my_role());

-- categories & budgets: สมาชิกครอบครัวจัดการร่วมกัน (ลบหมวด = archived)
create policy categories_all on public.categories for all using (family_id = public.my_family_id()) with check (family_id = public.my_family_id());
create policy budgets_all on public.budgets for all using (family_id = public.my_family_id()) with check (family_id = public.my_family_id());

-- transactions: ทุกคนในครอบครัวเห็นทั้งหมด / แก้ไขได้เฉพาะรายการที่ตนบันทึก / ไม่มี hard delete
create policy tx_select on public.transactions for select using (family_id = public.my_family_id());
create policy tx_insert on public.transactions for insert with check (public.my_family_id() is not null);
create policy tx_update on public.transactions for update
  using (family_id = public.my_family_id() and recorded_by_user = auth.uid())
  with check (family_id = public.my_family_id());

-- settlement payments: เพิ่มได้ ลบได้เฉพาะที่ตนบันทึก
create policy pay_select on public.settlement_payments for select using (family_id = public.my_family_id());
create policy pay_insert on public.settlement_payments for insert with check (public.my_family_id() is not null);
create policy pay_delete on public.settlement_payments for delete using (family_id = public.my_family_id() and recorded_by = public.my_role());

-- month closings: append-only
create policy closings_select on public.month_closings for select using (family_id = public.my_family_id());
create policy closings_insert on public.month_closings for insert with check (public.my_family_id() is not null);

create policy audit_select on public.audit_log for select using (family_id = public.my_family_id());

-- ---------- Storage: รูปใบเสร็จ (bucket ส่วนตัว, โฟลเดอร์ตาม family_id) ----------
insert into storage.buckets (id, name, public) values ('receipts', 'receipts', false) on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('avatars', 'avatars', true) on conflict (id) do nothing;

create policy receipts_rw on storage.objects for all to authenticated
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = public.my_family_id()::text)
  with check (bucket_id = 'receipts' and (storage.foldername(name))[1] = public.my_family_id()::text);
create policy avatars_read on storage.objects for select using (bucket_id = 'avatars');
create policy avatars_write on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy avatars_update on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------- Realtime: ให้สามี-ภรรยาเห็นข้อมูลอัปเดตทันที ----------
alter publication supabase_realtime add table
  public.transactions, public.settlement_payments, public.categories,
  public.budgets, public.month_closings, public.family_members, public.families;

-- ---------- สิทธิ์ระดับตาราง (RLS ด้านบนยังเป็นตัวกรองข้อมูล) ----------
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on function public.create_family(text, text, text), public.join_family(text, text),
  public.my_family_id(), public.my_role(), public.is_month_closed(uuid, text) to authenticated;
