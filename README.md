# Family Money | บัญชีครอบครัว

เว็บแอป (PWA) บันทึกรายรับ-รายจ่ายสำหรับสามีและภรรยา ใช้คนละเครื่องได้ ข้อมูลซิงก์แบบ Real-time และคำนวณยอดหักลบค่าใช้จ่ายส่วนกลางสิ้นเดือนให้อัตโนมัติ

**เทคโนโลยี:** React 18 + TypeScript · Vite · Tailwind CSS · Supabase (Auth, Postgres, RLS, Storage, Realtime) · Recharts · Lucide React · date-fns · jsPDF + html2canvas · SheetJS · Vitest


> 💚 **แจกฟรีสำหรับทุกครอบครัว** — ใช้ได้ทันทีโดยไม่ต้องเขียนโค้ด ดูหัวข้อ “ติดตั้งให้ครอบครัวของคุณ (ไม่ต้องเขียนโค้ด)” ด้านล่าง แต่ละครอบครัวใช้ฐานข้อมูล Supabase ของตัวเอง ข้อมูลการเงินจึงไม่ไปอยู่กับใคร

## ⭐ ติดตั้งให้ครอบครัวของคุณ (ไม่ต้องเขียนโค้ด, ฟรี, ประมาณ 15 นาที)

1. **Fork** repository นี้ (ปุ่ม Fork มุมขวาบนของ GitHub)
2. สร้างโปรเจกต์ฟรีที่ https://supabase.com (Region: Singapore)
3. Supabase → **SQL Editor** → วางเนื้อหาไฟล์ `supabase/migrations/001_family_money.sql` ทั้งไฟล์ → **Run**
4. Supabase → **Authentication → Sign In / Providers** → ปิด **Confirm email** → Save
5. Supabase → **Authentication → URL Configuration** → Site URL = `https://<ชื่อผู้ใช้ GitHub>.github.io/family-money/`
6. Supabase → **Project Settings → API Keys** คัดลอก **Project URL** และ **anon public key** (⚠️ ห้ามใช้ service_role)
7. GitHub repo ที่ fork → **Settings → Secrets and variables → Actions → แท็บ Variables** → เพิ่ม 2 ตัว
   - `VITE_SUPABASE_URL` = Project URL
   - `VITE_SUPABASE_ANON_KEY` = anon public key
8. GitHub → **Settings → Pages** → Source เลือก **GitHub Actions**
9. แท็บ **Actions** → เลือก “Deploy to GitHub Pages” → **Run workflow** → รอ 2–3 นาที
10. เปิด `https://<ชื่อผู้ใช้ GitHub>.github.io/family-money/` ใน **Safari บน iPhone** → ปุ่มแชร์ → **เพิ่มไปยังหน้าจอโฮม** (Android: Chrome → ⋮ → ติดตั้งแอป)
11. สามีหรือภรรยาสมัครก่อน → สร้างครอบครัว → ส่งรหัสเชิญในหน้าตั้งค่าให้อีกฝ่าย
12. 🔒 เมื่อสมัครครบ 2 คนแล้ว: Supabase → Authentication → Sign In / Providers → ปิด **Allow new users to sign up** เพื่อไม่ให้ใครสมัครเพิ่ม

> ถ้าข้ามข้อ 7 แอปจะเปิดใน “โหมดสาธิต” ด้วยข้อมูลจำลอง เหมาะสำหรับลองดูก่อน
> Supabase แบบฟรีจะพักโปรเจกต์ถ้าไม่มีการใช้งาน 7 วัน (กดเปิดใหม่ได้ ข้อมูลไม่หาย) และควรกด “สำรอง (JSON)” ในหน้าตั้งค่าเป็นประจำ

---

## 1. ลองใช้ทันที (โหมดสาธิต)

```bash
npm install
npm run dev
```

เปิด http://localhost:5173 ถ้ายังไม่ได้ตั้งค่า Supabase แอปจะเข้าสู่ **โหมดสาธิต** อัตโนมัติ
- มีแถบสีเหลืองแจ้งตลอดเวลาว่าเป็น **ข้อมูลจำลอง** (ชื่อผู้ใช้ก็มีคำว่า “(จำลอง)” และไฟล์ PDF/Excel จะมีคำเตือนกำกับไว้)
- ข้อมูลเก็บใน localStorage ของเบราว์เซอร์นั้นเท่านั้น
- เปิด 2 แท็บ แล้วเลือก “สามี” กับ “ภรรยา” จะเห็นข้อมูลซิงก์ข้ามแท็บกัน
- เดือนปัจจุบันใช้ตัวเลขตามตัวอย่างในโจทย์ (สามีจ่าย 11,000 / ภรรยาจ่าย 9,000 → ภรรยาโอนคืนสามี 1,000)

## 2. รัน Unit Tests

```bash
npm test
```

ทดสอบ `src/lib/settlement.test.ts` ทั้งหมด 24 กรณี ได้แก่ 50:50 (ตัวอย่าง ธ.ค.), 60:40, 70:30, ไม่มีค่าใช้จ่าย, จ่ายพอดีตามสัดส่วน, โอนคืนบางส่วนแล้วโอนครบ, โอนเกินยอด, โอนผิดทิศทาง, การปัดเศษสตางค์, ไม่รวมค่าใช้จ่ายส่วนตัว/รายรับ/รายการที่ลบ, ให้คนใดคนหนึ่งรับผิดชอบ 100%, คิดจากผู้จ่ายจริงไม่ใช่ผู้บันทึก, กันการนับซ้ำ และการตรวจข้อมูลก่อนบันทึก

## 3. เชื่อมต่อ Supabase (ใช้งานจริง)

1. สร้างโปรเจกต์ที่ https://supabase.com (เลือก Region: Singapore เพื่อให้เร็ว)
2. ไปที่ **SQL Editor** → วางเนื้อหาไฟล์ `supabase/migrations/001_family_money.sql` ทั้งไฟล์ → **Run**
   - สร้างตาราง, RLS policies, triggers, storage buckets (`receipts`, `avatars`) และเปิด Realtime ให้ครบ
3. **Authentication → Providers → Email** เปิดไว้ (จะเปิด “Confirm email” หรือไม่ก็ได้)
4. **Authentication → URL Configuration** ใส่ Site URL เป็นโดเมนที่ deploy (เช่น `https://family-money.vercel.app`)
5. **Project Settings → API** คัดลอก `Project URL` และ `anon public` key
6. สร้างไฟล์ `.env.local` (ดูตัวอย่างที่ `.env.example`):
   ```
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJhbGciOi...
   ```
   > ⚠️ **ห้ามใส่ `service_role` key** ใน frontend หรือในไฟล์ `.env` ที่ขึ้นต้นด้วย `VITE_` เพราะจะถูกฝังในโค้ดที่ผู้ใช้ดาวน์โหลด แอปนี้ใช้แค่ anon key และป้องกันข้อมูลด้วย RLS
7. `npm run dev` อีกครั้ง → จะเห็นหน้าเข้าสู่ระบบจริง

**ขั้นตอนใช้งานครั้งแรก**
1. คนแรก (เช่น สามี) สมัครสมาชิก → “สร้างครอบครัวใหม่” → เลือกบทบาท
2. เปิด **ตั้งค่า** → เห็น **รหัสเชิญ 8 ตัว** → ส่งให้คู่สมรส
3. คนที่สองสมัครสมาชิก → “เข้าร่วมด้วยรหัสเชิญ” → ระบบให้บทบาทที่เหลืออัตโนมัติ
4. ครอบครัวหนึ่งมีได้ 2 คนเท่านั้น (สามี 1 + ภรรยา 1)

## 4. Deploy

### Vercel (แนะนำ)
1. Push โค้ดขึ้น GitHub
2. https://vercel.com → New Project → เลือก repo (Framework: Vite จะตรวจพบเอง)
3. Environment Variables: ใส่ `VITE_SUPABASE_URL` และ `VITE_SUPABASE_ANON_KEY`
4. Deploy → นำ URL ไปใส่ใน Supabase → Authentication → URL Configuration

### Netlify / Cloudflare Pages
- Build command: `npm run build` · Output: `dist` · ใส่ env 2 ตัวเดียวกัน
- แอปใช้ HashRouter (`/#/settlement`) จึงไม่ต้องตั้งค่า rewrite

### ติดตั้งบนมือถือ (PWA)
- **iPhone (Safari):** ปุ่มแชร์ → “เพิ่มไปยังหน้าจอโฮม”
- **Android (Chrome):** เมนู ⋮ → “ติดตั้งแอป” / “เพิ่มลงในหน้าจอหลัก”

### ไฟล์เดโม HTML ไฟล์เดียว
`npm run build:demo-single` → ได้ `dist-single/index.html` (โหมดสาธิต) เปิดได้โดยไม่ต้องมีเซิร์ฟเวอร์

---

## 5. โครงสร้างโปรเจกต์

```
family-money/
├── supabase/migrations/001_family_money.sql   # Schema + RLS + triggers + storage + realtime
├── public/                                    # manifest, service worker, ไอคอน PWA
└── src/
    ├── lib/                     # ⭐ Business logic (ไม่ขึ้นกับ UI)
    │   ├── settlement.ts        # คำนวณยอดหักลบ/โอนคืน
    │   ├── settlement.test.ts   # Unit tests
    │   ├── money.ts             # จำนวนเงินแบบสตางค์ + การปัดเศษ
    │   ├── reports.ts           # สรุปรายเดือน/รายปี/หมวดหมู่/งบประมาณ
    │   ├── validation.ts        # ตรวจข้อมูลก่อนบันทึก
    │   ├── dates.ts             # แสดงผล พ.ศ. / จัดเก็บ ISO
    │   ├── export.ts            # PDF, Excel, JSON backup
    │   ├── defaults.ts          # หมวดหมู่เริ่มต้น, ป้ายกำกับ
    │   └── types.ts
    ├── data/                    # ชั้นข้อมูล (สลับ Demo ↔ Supabase ได้)
    │   ├── repository.ts        # interface กลาง
    │   ├── demoRepository.ts    # ข้อมูลจำลอง (localStorage)
    │   └── supabaseRepository.ts
    ├── context/AppContext.tsx   # สถานะผู้ใช้/ข้อมูล/realtime/toast
    ├── components/              # Layout, ฟอร์มรายการ, กราฟ, UI พื้นฐาน
    └── pages/                   # หน้าหลัก, บันทึกรายการ, สรุปยอด, รายงาน, งบประมาณ, ตั้งค่า
```

## 6. หลักการคำนวณ (ระบบหักลบค่าใช้จ่ายส่วนกลาง)

- เก็บเงินเป็น **สตางค์ (จำนวนเต็ม)** ทุกที่ ไม่มีปัญหาทศนิยมแบบ floating point
- ต่อรายการส่วนกลาง: `ส่วนของสามี = ปัดครึ่งขึ้น(จำนวนเงิน × สัดส่วนสามี%)` และ `ส่วนของภรรยา = จำนวนเงิน − ส่วนของสามี` → ผลรวมตรงกับยอดจริงทุกสตางค์
- ถ้ารายการกำหนดให้ “สามี 100%” หรือ “ภรรยา 100%” จะไม่ใช้สัดส่วน
- `ยอดสุทธิสามี = สามีจ่ายจริง − สามีควรรับผิดชอบ` → บวก: ภรรยาคืนสามี / ลบ: สามีคืนภรรยา / 0: ไม่มียอดค้าง
- หักยอดโอนคืนของเดือนนั้น → สถานะ: รอชำระ / ชำระบางส่วน / ชำระครบแล้ว / โอนเกินยอด
- นับเฉพาะ `type = expense`, `scope = shared`, ยังไม่ถูกลบ โดยกันไม่ให้ id ซ้ำถูกนับสองครั้ง รายการโอนคืนเก็บแยกในตาราง `settlement_payments` จึงไม่ถูกนับเป็นค่าใช้จ่าย

## 7. ความปลอดภัยและการป้องกันข้อมูล

| ข้อกำหนด | วิธีที่ทำ |
|---|---|
| ครอบครัวอื่นเข้าถึงข้อมูลไม่ได้ | RLS ทุกตาราง ผ่าน `my_family_id()` · storage แยกโฟลเดอร์ตาม family_id |
| แก้/ลบได้เฉพาะรายการของตัวเอง | policy `recorded_by_user = auth.uid()` · trigger บังคับผู้บันทึกจาก session (ปลอมไม่ได้) |
| ลบโดยไม่ตั้งใจ | กล่องยืนยัน + soft delete + ปุ่ม “เลิกทำ” + กู้คืนได้จากหน้าตั้งค่า · ไม่มี policy สำหรับ hard delete |
| ล็อกเดือนที่ปิดยอด | trigger `tx_guard` ปฏิเสธการเพิ่ม/แก้ไขรายการในเดือนที่ปิดแล้ว · เปิดยอดใหม่ต้องระบุเหตุผล (check constraint) |
| ประวัติการเปลี่ยนแปลง | `audit_log` บันทึกทุกการเพิ่ม/แก้ไขรายการและการโอน · `month_closings` เป็น append-only |
| ตรวจข้อมูล | ตรวจในฟอร์ม (`validation.ts`) และ check constraints ในฐานข้อมูล |
| สำรองข้อมูล | ส่งออก JSON / Excel ได้จากหน้าตั้งค่า |

SQL ทั้งไฟล์ทดสอบแล้วบน PostgreSQL 16 (จำลอง schema `auth`/`storage` ของ Supabase) ครอบคลุมการสร้าง/เข้าร่วมครอบครัว, การปลอมผู้บันทึก, การแก้รายการของอีกฝ่าย, การมองไม่เห็นข้อมูลของคนนอก, การล็อกเดือนที่ปิดยอด และการเปิดยอดใหม่

## 8. ต่อยอดได้ในอนาคต

- รายการประจำ (recurring) เช่น ค่าเน็ต ค่าส่วนกลาง
- แจ้งเตือนผ่าน LINE Notify / Web Push เมื่อใกล้เกินงบ
- นำเข้าข้อมูลจากไฟล์ backup / สแกนใบเสร็จอัตโนมัติ (OCR)
- รองรับสมาชิกเพิ่ม (ลูก/พ่อแม่) โดยขยาย `role` และตรรกะสัดส่วนใน `settlement.ts`
