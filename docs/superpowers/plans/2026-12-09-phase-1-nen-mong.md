# Giai đoạn 1 – Nền móng: dữ liệu, phân quyền, tài khoản – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Dựng nền móng cho website showroom siêu xe 3D: CSDL 22 bảng có migration và RLS đã kiểm thử, tài khoản (email/mật khẩu, Google, xác minh email, đặt lại mật khẩu, hồ sơ), phân quyền admin, song ngữ Việt/Anh, CI chạy xanh, bản demo luôn sống và có sao lưu hằng ngày.

**Architecture:** Next.js (App Router) gọi thẳng Supabase bằng publishable key dưới sự bảo vệ của RLS; mọi thao tác đặc quyền (đổi vai trò, cron) chạy ở Server Action/Route Handler với secret key. Schema quản lý bằng migration imperative của Supabase CLI, kiểm thử RLS bằng pgTAP (`supabase test db`) trên Postgres cục bộ trong Docker. Phân quyền dựa trên cột `profiles.role`, đọc qua hàm trong schema `private` (không lộ ra Data API).

**Tech Stack:** Next.js 16 (file `proxy.ts` thay `middleware.ts`), TypeScript strict, Tailwind CSS v4, shadcn/ui, `@supabase/supabase-js` + `@supabase/ssr`, next-intl 4, Zod, Vitest, Playwright, pgTAP, Supabase CLI (devDependency, ghim phiên bản), pnpm, GitHub Actions, Vercel Hobby.

**Spec:** `Đặc tả yêu cầu phần mềm (SRS) – Website showroom siêu xe 3D.md` (gốc repo) và tài liệu "Kế hoạch triển khai – Website showroom siêu xe 3D", mục "Giai đoạn 1" (https://claude.ai/artifact/EpqzkXUTE9MoC29PZRNTGr).

**Yêu cầu phủ:** FR-20, FR-21, FR-22, FR-70, FR-94 · NFR-04, NFR-07, NFR-08, NFR-11, NFR-12 · chuẩn bị NFR-14 (ô đồng ý khi đăng ký).

**Ngân sách thời gian:** ≈ 74 giờ (số giờ ghi ở tiêu đề mỗi task), tức gần 4 tuần ở mức 20 giờ/tuần, nhiều hơn ước tính 3 tuần của kế hoạch tổng vì phải tự thiết kế lại schema. Nếu cần cắt: Task 15 (E2E) thu gọn còn kịch bản đăng ký, Task 13 bỏ phần ảnh đại diện sang GĐ2.

---

## Khoảng trống đã biết và cách xử lý

| Khoảng trống | Xử lý trong kế hoạch này |
| --- | --- |
| `schema.sql` (17 bảng) và seed 5 xe mà SRS mục 6 nhắc tới **không có** trong repo hay thư mục dự án | Thiết kế lại toàn bộ 22 bảng từ SRS mục 6.1–6.4 (bảng "Thiết kế dữ liệu" bên dưới). Task 1 bước đầu tìm lại tệp gốc một lần nữa; nếu tìm thấy thì đối chiếu cột với thiết kế này trước khi viết migration, khác biệt ghi vào `docs/decisions/0001-schema-source.md`. |
| Kế hoạch 6 giai đoạn nói "migration 1 = schema.sql, migration 2 = 5 bảng mới" | Vì không có `schema.sql`, migration chia theo **miền dữ liệu** (6 tệp, Task 3–8), mỗi tệp gồm bảng, ràng buộc, GRANT và RLS của miền đó. Dễ review và dễ kiểm thử hơn. |
| Danh sách 5 xe mẫu chưa chốt (SRS 13.2) | Seed dùng 5 xe mẫu đánh dấu rõ là dữ liệu demo, `glb_url` để trống; chốt xe thật và mô hình có giấy phép trước Giai đoạn 2. |
| Nhà cung cấp SMTP chưa chọn | Từ 2026-06-03, project Supabase Free mới dùng SMTP mặc định **không sửa được mẫu email**, và SMTP mặc định giới hạn số thư rất thấp. Local dùng Mailpit của CLI; demo cấu hình một SMTP có gói miễn phí (Task 15). Route xác thực xử lý cả hai kiểu liên kết (`code` và `token_hash`) nên chạy được dù chưa sửa mẫu. |

## Global Constraints

- Mọi bảng trong schema `public` bật RLS (NFR-04: 100%). Bảng mới **không còn tự lộ ra Data API** (Supabase enforce từ 2026-10-30), nên mỗi migration phải `GRANT` tường minh cho `anon`/`authenticated` đúng những thao tác bảng đó cho phép, không hơn.
- Secret key (`SUPABASE_SECRET_KEY`, `sb_secret_…`) chỉ dùng ở máy chủ, tệp dùng nó phải `import 'server-only'`; không có biến `NEXT_PUBLIC_` nào chứa khoá bí mật. Trình duyệt chỉ dùng `NEXT_PUBLIC_SUPABASE_URL` và `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
- Kiểm tra đăng nhập ở máy chủ dùng `supabase.auth.getClaims()` (xác minh chữ ký JWT), không dùng `getSession()` cho quyết định phân quyền.
- Không dùng `user_metadata` / `raw_user_meta_data` cho phân quyền; vai trò chỉ nằm ở `profiles.role`.
- Không dùng `auth.role()` trong policy; dùng mệnh đề `TO anon` / `TO authenticated` kèm điều kiện sở hữu. Gọi hàm trong policy dạng `(select auth.uid())`, `(select private.is_staff())` để Postgres cache theo câu lệnh.
- Policy `UPDATE` luôn có cả `USING` và `WITH CHECK`.
- Hàm `SECURITY DEFINER` chỉ nằm trong schema `private` (không lộ ra Data API), có `set search_path = ''`.
- Tiền: mọi cột tiền là `bigint`, đơn vị VND, không có số lẻ (FR-73). Tỷ lệ là `numeric`.
- Văn bản hiển thị song ngữ dùng domain `i18n_text` = `jsonb` dạng `{"vi": "...", "en": "..."}` (SRS 6.3).
- Ngôn ngữ: `vi` (mặc định) và `en`; URL tiếng Việt không có tiền tố (`/login`), tiếng Anh có tiền tố (`/en/login`) để giữ đúng đường dẫn SRS 8.1.
- 100% chuỗi giao diện qua `messages/vi.json` và `messages/en.json` (NFR-11); lint chặn chuỗi ghi cứng trong JSX.
- Build chỉ hợp nhất khi qua kiểm kiểu, lint và kiểm thử (NFR-12). TypeScript `strict: true`, `noUncheckedIndexedAccess: true`.
- Ghim phiên bản mọi gói và commit lockfile; Supabase CLI ghim trong `devDependencies` và CI gọi qua `pnpm exec supabase`. CLI v3 mặc định chạy local và hỏi xác nhận trước khi đổi project thật: luôn kiểm tra cờ bằng `--help` trước khi viết lệnh vào workflow.
- Ngân sách hạ tầng 0 đồng: chỉ dùng gói miễn phí (Supabase Free ×2 project, Vercel Hobby, GitHub Actions).

## Review Focus

1. **Chuyển hướng mở qua tham số `next`** ở `/auth/callback` và `/auth/confirm`: `next=https://evil.com` hoặc `next=//evil.com` phải về `/`. Test: `safeNextPath` ở Task 11.
2. **Khách tự nâng quyền**: khách gọi thẳng REST `PATCH /rest/v1/profiles?id=eq.<mình>` với `{"role":"admin"}` phải bị từ chối; admin tự hạ quyền mình hoặc hạ admin cuối cùng cũng bị từ chối. Test: pgTAP ở Task 5 và Vitest ở Task 14.
3. **Đăng ký bằng Google bỏ qua ô đồng ý chính sách** (NFR-14): người dùng OAuth lần đầu phải qua trang đồng ý trước khi vào `/account/*`. Test: `needsConsent` ở Task 11.
4. **Bản sao lưu lộ dữ liệu cá nhân**: artifact của GitHub Actions trên repo công khai ai đăng nhập GitHub cũng tải được, nên bản dump phải được mã hoá trước khi tải lên. Test: bước kiểm tra trong `backup.yml` ở Task 12.
5. **Cron giữ kết nối âm thầm ngừng**: GitHub tắt workflow định kỳ sau 60 ngày repo không có hoạt động, và ping lỗi mà workflow vẫn xanh thì DB sẽ bị tạm dừng mà không ai biết. Workflow phải thất bại khi nhận mã khác 200, và runbook ghi cách bật lại. Test: route keepalive ở Task 12.

---

## Cấu trúc tệp

```
.github/workflows/
  ci.yml                 # typecheck, lint, unit, pgTAP, build, quét bundle, E2E
  keepalive.yml          # cron hằng ngày ping dev + demo
  backup.yml             # pg_dump hằng ngày, mã hoá, giữ 14 ngày
  restore-drill.yml      # thủ công: tải bản mới nhất, giải mã, khôi phục vào Postgres cục bộ
  db-deploy.yml          # thủ công: đẩy migration lên dev rồi demo
supabase/
  config.toml
  migrations/            # 6 tệp, tạo bằng `supabase migration new`
  seeds/01_settings.sql  02_catalog.sql  90_test_users.sql
  tests/_helpers.sql  00_rls_coverage.test.sql  10_catalog.test.sql  20_profiles.test.sql
        30_customer_data.test.sql  40_orders.test.sql  50_chat_rates_audit.test.sql
messages/vi.json  en.json
src/
  proxy.ts                         # next-intl + làm mới phiên Supabase
  i18n/routing.ts  request.ts  navigation.ts
  lib/env.ts  env.server.ts        # đọc và kiểm biến môi trường bằng Zod
  lib/supabase/client.ts  server.ts  admin.ts  session.ts
  lib/auth/roles.ts  current-user.ts  safe-next.ts  consent.ts
  lib/i18n-text.ts
  lib/validation/auth.ts  profile.ts
  lib/cron.ts
  types/database.ts                # sinh bằng `supabase gen types`
  app/[locale]/layout.tsx  page.tsx
  app/[locale]/(auth)/login/ register/ reset/ reset/update/
  app/[locale]/account/profile/  account/consent/
  app/[locale]/admin/layout.tsx  admin/users/
  app/[locale]/privacy/  terms/
  app/auth/callback/route.ts  auth/confirm/route.ts  auth/signout/route.ts
  app/api/cron/keepalive/route.ts
scripts/check-client-bundle.mjs  scripts/backup/encrypt-check.sh
tests/unit/**   e2e/**
docs/runbooks/backup-restore.md  docs/runbooks/environments.md  docs/decisions/0001-schema-source.md
```

---

## Thiết kế dữ liệu (dùng cho Task 3–8)

**Enum** (schema `public`):

| Tên | Giá trị |
| --- | --- |
| `user_role` | `customer`, `staff`, `admin` |
| `car_status` | `available`, `holding` (đang giữ trong lúc thanh toán), `reserved` (đã cọc), `sold` |
| `car_condition` | `new`, `used` |
| `body_type` | `coupe`, `convertible`, `roadster`, `sedan`, `suv`, `hatchback` |
| `fuel_type` | `petrol`, `diesel`, `hybrid`, `electric` |
| `media_type` | `image`, `video`, `panorama` |
| `option_type` | `paint`, `wheel`, `interior` |
| `booking_status` | `pending`, `confirmed`, `rejected`, `cancelled`, `completed` |
| `inquiry_status` | `new`, `in_progress`, `closed` |
| `order_status` | `pending_payment`, `deposit_paid`, `cancelled`, `expired`, `refunded`, `completed` |
| `payment_status` | `pending`, `succeeded`, `failed`, `refunded` |
| `conversation_kind` | `staff`, `bot` |
| `conversation_status` | `open`, `handed_off`, `closed` |
| `sender_type` | `customer`, `staff`, `bot` |

**Domain:** `i18n_text` = `jsonb` với `check (jsonb_typeof(value->'vi') = 'string' and jsonb_typeof(value->'en') = 'string')`.

**Bảng** (mọi bảng có `created_at timestamptz not null default now()`; bảng có cột `updated_at` dùng trigger `private.set_updated_at()`; khoá chính `uuid default gen_random_uuid()` trừ khi ghi khác):

| Bảng | Cột (ngoài id/created_at) và ràng buộc |
| --- | --- |
| `brands` | `name text unique not null`, `slug text unique not null`, `country text`, `logo_url text`, `description i18n_text` |
| `car_models` | `brand_id → brands on delete restrict`, `name text not null`, `slug text unique not null`, `body_type body_type not null`, `description i18n_text`; `unique (brand_id, name)` |
| `cars` | `model_id → car_models restrict`, `slug text unique not null`, `vin text unique`, `year int check 1950–2100`, `price bigint check > 0`, `status car_status default 'available'`, `condition car_condition not null`, `fuel_type fuel_type not null`, `mileage_km int default 0 check >= 0`, `description i18n_text`, `glb_url text`, `thumbnail_url text`, `is_published bool default false`, `model_license text`, `model_author text`, `model_source_url text`, `model_downloaded_at date`, `updated_at` |
| `car_specs` | `car_id uuid primary key → cars cascade`, `horsepower int`, `torque_nm int`, `top_speed_kmh int`, `accel_0_100 numeric(4,2)`, `transmission text` (các số đều `check > 0`) |
| `car_media` | `car_id → cars cascade`, `type media_type`, `url text not null`, `alt i18n_text`, `sort_order int default 0` |
| `config_options` | `model_id → car_models cascade`, `type option_type`, `name i18n_text not null`, `price_delta bigint default 0 check >= 0`, `material_key text check in ('body_paint','wheel_rim','interior_main')`, `value_hex text check ~ '^#[0-9A-Fa-f]{6}$'`, `is_default bool default false`, `sort_order int default 0` |
| `showroom_slots` | `car_id uuid unique not null → cars cascade`, `pos_x/pos_y/pos_z double precision not null`, `rot_y double precision default 0`, `scale double precision default 1 check > 0` |
| `profiles` | `id uuid primary key → auth.users on delete cascade`, `email text not null`, `full_name text`, `phone text check ~ '^\+?[0-9]{9,15}$'`, `avatar_url text`, `role user_role not null default 'customer'`, `locale text default 'vi' check in ('vi','en')`, `terms_accepted_at timestamptz`, `terms_version text`, `updated_at` |
| `favorites` | khoá chính `(user_id, car_id)`; `user_id → profiles cascade`, `car_id → cars cascade` |
| `saved_configs` | `user_id → profiles cascade`, `car_id → cars cascade`, `name text`, `options_json jsonb not null`, `total_price bigint check > 0` |
| `test_drive_bookings` | `user_id → profiles cascade`, `car_id → cars cascade`, `scheduled_at timestamptz not null`, `ends_at timestamptz not null check ends_at > scheduled_at`, `status booking_status default 'pending'`, `customer_note text`, `staff_note text`, `updated_at`; **`exclude using gist (car_id with =, tstzrange(scheduled_at, ends_at) with &&) where (status in ('pending','confirmed'))`** (cần `btree_gist`) |
| `inquiries` | `car_id → cars set null`, `user_id → profiles set null`, `name text not null`, `email text not null`, `phone text`, `message text not null check length ≤ 2000`, `status inquiry_status default 'new'` |
| `reviews` | `user_id → profiles cascade`, `car_id → cars cascade`, `rating smallint check 1–5`, `comment text check length ≤ 2000`, `is_approved bool default false`; `unique (user_id, car_id)` |
| `notifications` | `user_id → profiles cascade`, `type text not null`, `payload jsonb default '{}'`, `read_at timestamptz` |
| `orders` | `user_id → profiles restrict`, `car_id → cars restrict`, `saved_config_id → saved_configs set null`, `total_price bigint check > 0`, `deposit_amount bigint check > 0 and <= total_price`, `status order_status default 'pending_payment'`, `expires_at timestamptz`, `updated_at`; `check (status <> 'pending_payment' or expires_at is not null)`; **chỉ mục duy nhất `orders_one_active_per_car on orders(car_id) where status in ('pending_payment','deposit_paid')`** (FR-44) |
| `payments` | `order_id → orders restrict`, `provider text not null`, `transaction_ref text not null`, `amount bigint check > 0`, `status payment_status default 'pending'`, `raw jsonb`, `updated_at`; `unique (provider, transaction_ref)` |
| `webhook_events` | `provider text not null`, `event_id text not null`, `payload jsonb not null`, `processed_at timestamptz`; `unique (provider, event_id)` |
| `app_settings` | `key text primary key`, `value jsonb not null`, `description text`, `updated_at`, `updated_by uuid → profiles set null` |
| `exchange_rates` | `currency char(3) check ~ '^[A-Z]{3}$'`, `rate_per_vnd numeric(20,10) check > 0`, `fetched_at timestamptz not null`, `source text not null`; chỉ mục `(currency, fetched_at desc)` |
| `conversations` | `customer_id → profiles cascade not null`, `staff_id → profiles set null`, `kind conversation_kind`, `status conversation_status default 'open'`, `updated_at` |
| `messages` | `conversation_id → conversations cascade`, `sender_type sender_type`, `sender_id → profiles set null` (null khi là bot), `content text check length 1–4000`, `read_at timestamptz` |
| `audit_logs` | `id bigint generated always as identity primary key`, `actor_id uuid`, `action text not null`, `entity text not null`, `entity_id text`, `details jsonb default '{}'` |

Tổng: 17 bảng gốc theo SRS 6.1–6.2 + 5 bảng mới SRS 6.3 = 22 bảng. Cột bổ sung SRS 6.3 đã gộp sẵn (`orders.expires_at`, các cột `i18n_text`, cột giấy phép trên `cars`).

**Ma trận RLS** (S = SELECT, I = INSERT, U = UPDATE, D = DELETE; "staff" nghĩa là `private.is_staff()` đúng, tức staff hoặc admin; ô trống = không có policy và không GRANT):

| Bảng | anon | authenticated (chủ sở hữu) | staff | admin thêm | Ghi chú |
| --- | --- | --- | --- | --- | --- |
| `brands`, `car_models` | S | S | S I U D | | |
| `cars` | S nếu `is_published` | S nếu `is_published` | S tất cả, I U D | | |
| `car_specs`, `car_media`, `showroom_slots` | S nếu xe cha đã publish | như anon | S I U D | | |
| `config_options` | S | S | S I U D | | tuỳ chọn cấu hình không nhạy cảm nên ai cũng đọc |
| `profiles` | | S của mình; U của mình chỉ các cột `full_name, phone, avatar_url, locale, terms_accepted_at, terms_version` | S tất cả | | không ai I (trigger tạo); không ai D qua API; `role` chỉ service role đổi |
| `favorites` | | S I D của mình | S | | |
| `saved_configs` | | S I U D của mình | S | | |
| `test_drive_bookings` | | S của mình; I của mình với `status = 'pending'`; U của mình chỉ sang `cancelled` | S U | | |
| `inquiries` | I (`user_id is null`, `status = 'new'`) | I (`user_id` null hoặc của mình, `status = 'new'`); S của mình | S U | | |
| `reviews` | S nếu `is_approved` | S nếu approved hoặc của mình; I U D của mình (`is_approved` phải `false` trong WITH CHECK) | S U D | | |
| `notifications` | | S của mình; U của mình chỉ cột `read_at` | | | I chỉ service role |
| `orders` | | S của mình | S | | I/U chỉ service role (Route Handler ở GĐ4) |
| `payments` | | S nếu đơn cha là của mình | S | | ghi chỉ service role |
| `webhook_events` | | | | | chỉ service role |
| `app_settings` | S | S | S | I U | |
| `exchange_rates` | S | S | S | | ghi chỉ service role |
| `conversations` | | S I của mình (`customer_id = uid`, `staff_id is null`) | S U | | |
| `messages` | | S nếu hội thoại là của mình; I nếu hội thoại của mình và `sender_type = 'customer'`, `sender_id = uid`; U chỉ cột `read_at` | S I (`sender_type = 'staff'`, `sender_id = uid`), U `read_at` | | |
| `audit_logs` | | | | S | ghi chỉ service role |

**Hàm hỗ trợ** (schema `private`, `stable`, `security definer`, `set search_path = ''`, `grant usage on schema private` + `execute` cho `anon, authenticated`):
- `private.current_user_role() returns public.user_role` – đọc `profiles.role` theo `auth.uid()`, trả `null` khi chưa đăng nhập.
- `private.is_staff() returns boolean` – role ∈ {staff, admin}.
- `private.is_admin() returns boolean` – role = admin.

---

## Task 1: Khung dự án và CI tối thiểu (4 giờ)

**Files:**
- Create: `package.json`, `pnpm-lock.yaml`, `tsconfig.json`, `next.config.ts`, `eslint.config.mjs`, `.prettierrc`, `vitest.config.ts`, `components.json`, `src/app/layout.tsx` (Task 10 chuyển vào `src/app/[locale]/`), `src/app/globals.css`, `.env.example`, `.github/workflows/ci.yml`, `docs/decisions/0001-schema-source.md`
- Modify: `.gitignore` (thêm `.env*.local`, `.next`, `supabase/.temp`, `playwright-report`, `test-results`, `*.dump*`)
- Test: `tests/unit/smoke.test.ts`

**Interfaces:**
- Produces: script `pnpm typecheck` (`tsc --noEmit`), `pnpm lint`, `pnpm test` (`vitest run`), `pnpm build`, `pnpm format:check`; alias import `@/*` → `src/*`.

- [x] **Step 1:** Tìm lại `schema.sql` và tệp seed lần cuối (thư mục dự án, Google Drive/Downloads của người làm). Ghi kết quả và quyết định "thiết kế lại từ SRS" vào `docs/decisions/0001-schema-source.md` (bối cảnh, quyết định, hệ quả: bảng thiết kế ở kế hoạch này là nguồn sự thật).
- [x] **Step 2:** `corepack enable`, rồi tạo app bằng `pnpm create next-app@latest . --ts --eslint --tailwind --app --src-dir --import-alias "@/*"` (các câu hỏi khác giữ mặc định). Bật `strict` và `noUncheckedIndexedAccess` trong `tsconfig.json`. Thêm Prettier (`prettier-plugin-tailwindcss`), `pnpm dlx shadcn@latest init` (style mặc định, màu nền neutral).
- [x] **Step 3: Viết test smoke** `tests/unit/smoke.test.ts`: `expect(1 + 1).toBe(2)` – chỉ để xác nhận Vitest chạy trong CI.
- [x] **Step 4:** Tạo `.github/workflows/ci.yml` chạy trên `pull_request` và `push` vào `main`, job `quality` (ubuntu-latest, Node 24, `pnpm/action-setup`, cache pnpm): `pnpm install --frozen-lockfile` → `pnpm typecheck` → `pnpm lint` → `pnpm format:check` → `pnpm test` → `pnpm build`.
- [x] **Step 5: Chạy cục bộ** `pnpm typecheck && pnpm lint && pnpm test && pnpm build`. Expected: tất cả thoát mã 0.
- [x] **Step 6:** Bật branch protection cho `main` trên GitHub: bắt buộc job `quality` xanh trước khi merge (NFR-12).
- [x] **Step 7: Commit** `chore: scaffold Next.js app with strict TS, lint, Vitest and CI`.

## Task 2: Biến môi trường, Supabase cục bộ và các client (4 giờ)

**Files:**
- Create: `supabase/config.toml` (qua `pnpm exec supabase init`), `src/lib/env.ts`, `src/lib/env.server.ts`, `src/lib/supabase/client.ts`, `src/lib/supabase/server.ts`, `src/lib/supabase/admin.ts`, `src/lib/supabase/session.ts`, `src/proxy.ts`, `docs/runbooks/environments.md`
- Modify: `package.json` (thêm `supabase` vào devDependencies, script `db:start`, `db:reset`, `db:test`, `db:types`), `.env.example`
- Test: `tests/unit/env.test.ts`

**Interfaces:**
- Produces:
  - `publicEnv: { NEXT_PUBLIC_SUPABASE_URL: string; NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: string; NEXT_PUBLIC_SITE_URL: string }` từ `src/lib/env.ts`.
  - `serverEnv(): { SUPABASE_SECRET_KEY: string; CRON_SECRET: string }` từ `src/lib/env.server.ts` (có `import 'server-only'`, đọc lười để build không cần secret).
  - (kiểu `Database` có từ Task 9; trước đó dùng generic mặc định) `createBrowserSupabase(): SupabaseClient<Database>` (`client.ts`), `createServerSupabase(): Promise<SupabaseClient<Database>>` (`server.ts`, dùng `cookies()`), `createAdminSupabase(): SupabaseClient<Database>` (`admin.ts`, `server-only`, `auth.persistSession: false`).
  - `updateSession(request: NextRequest, response: NextResponse): Promise<NextResponse>` (`session.ts`) – gọi `getClaims()` để làm mới token và chép cookie sang `response`.

- [x] **Step 1: Viết test thất bại** `tests/unit/env.test.ts`:
  - `parsePublicEnv({})` ném lỗi có nhắc tên `NEXT_PUBLIC_SUPABASE_URL`.
  - `parsePublicEnv({...hợp lệ, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_abc'})` ném lỗi "secret key in public env".
  - `parsePublicEnv(hợp lệ)` trả đúng object.
- [x] **Step 2: Chạy** `pnpm test tests/unit/env.test.ts`. Expected: FAIL, `parsePublicEnv` chưa tồn tại.
- [x] **Step 3:** Viết `parsePublicEnv(raw: Record<string, string | undefined>): PublicEnv` bằng Zod trong `src/lib/env.ts` (URL hợp lệ, key không bắt đầu bằng `sb_secret_` và không chứa chuỗi `service_role`), rồi `export const publicEnv = parsePublicEnv({...})` liệt kê từng biến `process.env.NEXT_PUBLIC_*` (Next chỉ inline khi viết tường minh). Viết `serverEnv()` tương tự.
- [x] **Step 4: Chạy lại test.** Expected: PASS.
- [x] **Step 5:** `pnpm add -D -E supabase`, `pnpm exec supabase --version` (ghi phiên bản vào `environments.md`), `pnpm exec supabase init`, `pnpm exec supabase start`. Trong `config.toml`: `[auth] site_url = "http://localhost:3000"`, `additional_redirect_urls = ["http://localhost:3000/auth/callback", "http://localhost:3000/auth/confirm"]`, `[auth.email] enable_confirmations = true`, `[auth.external.google] enabled = true` với `client_id`/`secret` đọc từ `env(...)`, `[db.seed] sql_paths = ["./seeds/*.sql"]`. Ghi cổng Mailpit/Studio mà `supabase status` in ra vào `environments.md`.
- [x] **Step 6:** Viết 4 tệp trong `src/lib/supabase/` theo hướng dẫn hiện hành của `@supabase/ssr` cho Next.js (đọc `https://supabase.com/docs/guides/auth/server-side/nextjs.md` trước khi viết; tài liệu đã chuyển sang `proxy.ts` và `getClaims()`). Tạm thời `src/proxy.ts` chỉ gọi `updateSession`; Task 10 ghép next-intl vào. `matcher` loại trừ `_next/static`, `_next/image`, `favicon.ico`, tệp tĩnh có đuôi ảnh.
- [x] **Step 7:** `docs/runbooks/environments.md`: bảng 3 môi trường (local / dev / demo), biến nào đặt ở đâu (`.env.local`, Vercel, GitHub Secrets), cách lấy publishable/secret key mới (không dùng anon/service_role key cũ).
- [x] **Step 8: Chạy** `pnpm typecheck && pnpm test && pnpm build`. Expected: PASS (build không cần secret).
- [x] **Step 9: Commit** `feat: env validation, Supabase local stack and SSR clients`.

## Task 3: Migration nền và bộ kiểm thử pgTAP (4 giờ)

**Files:**
- Create: `supabase/migrations/<ts>_base.sql`, `supabase/tests/_helpers.sql`, `supabase/tests/00_rls_coverage.test.sql`
- Modify: `.github/workflows/ci.yml` (thêm job `database`)

**Interfaces:**
- Produces (SQL): extension `btree_gist` (schema `extensions`), extension `pgtap` chỉ bật trong test; 14 enum và domain `i18n_text` ở mục Thiết kế dữ liệu; schema `private`; `private.set_updated_at() returns trigger`.
- Produces (test helpers, tạo trong mỗi tệp test bằng `\ir _helpers.sql`): `tests.login_as(p_email text)` – đặt `request.jwt.claims` (`sub`, `email`, `role: authenticated`) và `set local role authenticated`; `tests.login_as_anon()`; `tests.logout()` – `reset role`; `tests.uid(p_email text) returns uuid`.

- [x] **Step 1:** `pnpm exec supabase migration new base`, viết enum, domain, schema `private` (`revoke all on schema private from public`), hàm `set_updated_at`.
- [x] **Step 2: Viết test** `00_rls_coverage.test.sql` (sẽ được mở rộng dần, giữ nguyên tên):
  - `select is((select count(*)::int from pg_tables where schemaname = 'public' and not rowsecurity), 0, 'every public table has RLS enabled');`
  - `select is((select count(*)::int from information_schema.role_table_grants where table_schema = 'public' and grantee in ('anon','authenticated') and privilege_type in ('TRUNCATE','REFERENCES','TRIGGER')), 0, 'no dangerous grants to API roles');`
  - `select is((select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prosecdef), 0, 'no SECURITY DEFINER functions in public');`
- [x] **Step 3:** Viết `_helpers.sql`. Kiểm tra `\ir` có chạy dưới `supabase test db` không; nếu không, chép nội dung helpers vào đầu mỗi tệp test và ghi lý do vào chú thích đầu `_helpers.sql`.
- [x] **Step 4: Chạy** `pnpm db:reset && pnpm db:test`. Expected: PASS (chưa có bảng nên các đếm đều 0).
- [x] **Step 5:** Thêm job `database` vào `ci.yml`: `pnpm exec supabase start -x studio,imgproxy,edge-runtime,logflare,vector` (kiểm tra tên dịch vụ bằng `supabase start --help`), `pnpm db:test`, (Task 9 thêm `pnpm db:types:check`). Hai job `quality` và `database` chạy song song, cả hai là check bắt buộc của `main`.
- [x] **Step 6: Commit** `feat(db): base enums, i18n_text domain, private schema and pgTAP harness`.

## Task 4: Bảng danh mục xe và RLS (5 giờ)

**Files:**
- Create: `supabase/migrations/<ts>_catalog.sql`, `supabase/tests/10_catalog.test.sql`
- Modify: `supabase/tests/00_rls_coverage.test.sql` (không cần sửa nếu truy vấn tổng quát)

**Interfaces:**
- Consumes: enum, `i18n_text`, `private.set_updated_at` (Task 3); `private.is_staff()` (Task 5). Thứ tự migration chốt: `base` → `accounts` → `catalog` → `customer_data` → `orders_payments` → `chat_rates_audit` → `avatars_bucket`, nên **làm Task 5 trước Task 4**.
- Produces: bảng `brands`, `car_models`, `cars`, `car_specs`, `car_media`, `config_options`, `showroom_slots` đúng bảng thiết kế; GRANT và policy theo ma trận RLS.

- [x] **Step 1: Viết test thất bại** `10_catalog.test.sql` (dữ liệu tạo ngay trong test, không phụ thuộc seed catalog): một xe publish, một xe chưa publish.
  - anon: `results_eq('select slug from cars order by slug', array['xe-cong-khai'])`.
  - anon: `throws_ok($$insert into brands(name, slug) values ('X','x')$$, '42501')`.
  - khách A: thấy `car_specs` của xe publish, không thấy của xe ẩn (`is(count, 1)`).
  - staff: thấy cả 2 xe; `lives_ok` insert/update/delete `brands`.
  - khách A: `update cars set price = 1` ảnh hưởng 0 dòng (`is((with u as (update ... returning 1) select count(*) from u), 0::bigint)`).
  - ràng buộc: `throws_ok` khi `price = 0` (`23514`), khi `value_hex = 'red'` (`23514`), khi `description = '{"vi":"a"}'` (`23514`).
- [x] **Step 2: Chạy** `pnpm db:test`. Expected: FAIL, bảng chưa tồn tại.
- [x] **Step 3:** `pnpm exec supabase migration new catalog`; viết bảng, chỉ mục khoá ngoại (mỗi cột FK có index), trigger `updated_at`, `alter table … enable row level security`, `grant select on … to anon, authenticated`, `grant insert, update, delete on … to authenticated` (policy giới hạn staff), policy theo ma trận.
- [x] **Step 4: Chạy** `pnpm db:reset && pnpm db:test`. Expected: PASS cả `00_` và `10_`.
- [x] **Step 5: Commit** `feat(db): catalog tables with public-read, staff-write RLS`.

## Task 5: Hồ sơ, vai trò và trigger tài khoản (5 giờ) – làm trước Task 4

**Files:**
- Create: `supabase/migrations/<ts>_accounts.sql`, `supabase/tests/20_profiles.test.sql`, `supabase/seeds/90_test_users.sql`

**Interfaces:**
- Produces:
  - Bảng `profiles` theo thiết kế; `private.current_user_role()`, `private.is_staff()`, `private.is_admin()`.
  - Trigger `on_auth_user_created` (AFTER INSERT on `auth.users`) gọi `private.handle_new_user()`: tạo `profiles` với `email`, `full_name` (từ `raw_user_meta_data->>'full_name'` hoặc `->>'name'` của Google), `avatar_url` (`->>'avatar_url'`), `terms_accepted_at`/`terms_version` chỉ khi metadata có `terms_version` (đăng ký email), `role = 'customer'` cố định.
  - Trigger `on_auth_user_email_changed` (AFTER UPDATE OF email on `auth.users`) đồng bộ `profiles.email`.
  - Trigger `profiles_guard_role` (BEFORE UPDATE on `profiles`) gọi `private.guard_role_change()`: nếu `new.role is distinct from old.role` và `current_user` không phải `service_role`/`postgres` thì `raise exception using errcode = '42501'`; nếu thay đổi làm số admin về 0 thì raise `P0001` với message `last_admin`.
  - GRANT: `select` và `update (full_name, phone, avatar_url, locale, terms_accepted_at, terms_version)` cho `authenticated`; không GRANT gì cho `anon`.
  - Seed người dùng thử (chỉ local/CI): `admin@showroom.test`, `staff@showroom.test`, `khach.a@showroom.test`, `khach.b@showroom.test`, mật khẩu thử ghi trong tệp seed, email đã xác minh; sau khi insert `auth.users` (+ `auth.identities`) thì `update profiles set role = …` cho admin và staff.

- [x] **Step 1: Viết test thất bại** `20_profiles.test.sql`:
  - Tạo người dùng mới vào `auth.users` có metadata `{"full_name":"Test","terms_version":"2026-12"}` → `profiles` có 1 dòng, `role = 'customer'`, `terms_accepted_at is not null`.
  - Tạo người dùng có metadata `{"role":"admin"}` → `role` vẫn là `customer`.
  - Khách A: chỉ đọc được 1 dòng `profiles` (của mình); `update profiles set full_name = 'A2' where id = tests.uid('khach.a@…')` ảnh hưởng 1 dòng; update hồ sơ khách B ảnh hưởng 0 dòng.
  - Khách A: `throws_ok($$update profiles set role = 'admin' where id = tests.uid('khach.a@showroom.test')$$, '42501')` (bị chặn bởi column grant).
  - Staff: đọc được 4 dòng trở lên; `throws_ok` khi tự đổi `role`.
  - Chạy với vai `postgres` (đại diện service role): hạ admin duy nhất xuống `customer` → `throws_ok(..., 'P0001', 'last_admin')`.
  - anon: `is((select count(*) from profiles), 0::bigint)`.
- [x] **Step 2: Chạy** `pnpm db:reset && pnpm db:test`. Expected: FAIL.
- [x] **Step 3:** Viết migration `accounts` và seed `90_test_users.sql` (theo mẫu insert `auth.users` + `auth.identities` dùng `crypt(<mật khẩu thử>, gen_salt('bf'))`, `email_confirmed_at = now()`).
- [x] **Step 4: Chạy lại.** Expected: PASS.
- [x] **Step 5: Commit** `feat(db): profiles, role helpers, signup trigger and role guard`.

## Task 6: Dữ liệu cá nhân của khách (6 giờ)

**Files:**
- Create: `supabase/migrations/<ts>_customer_data.sql`, `supabase/tests/30_customer_data.test.sql`

**Interfaces:**
- Consumes: `profiles`, `cars`, `private.is_staff()`.
- Produces: `favorites`, `saved_configs`, `test_drive_bookings` (có ràng buộc exclusion), `inquiries`, `reviews`, `notifications` với GRANT/policy theo ma trận.

- [x] **Step 1: Viết test thất bại** `30_customer_data.test.sql`:
  - Khách A thêm/xoá favorite của mình: `lives_ok`; thêm favorite với `user_id` của khách B: `throws_ok(..., '42501')`.
  - Khách B không thấy favorite/saved_config/booking của khách A (đếm = 0); staff thấy (đếm ≥ 1).
  - Lịch lái thử: A đặt 10:00–11:00 xe X `pending` → B đặt 10:30–11:30 cùng xe: `throws_ok(..., '23P01')`; B đặt cùng giờ ở xe Y: `lives_ok`; sau khi lịch của A chuyển `cancelled` (bằng staff), B đặt lại 10:30–11:30 xe X: `lives_ok`.
  - A tạo booking với `status = 'confirmed'`: `throws_ok(..., '42501')`; A đổi booking của mình sang `cancelled`: 1 dòng; sang `confirmed`: `throws_ok(..., '42501')`.
  - anon gửi inquiry `user_id null`: `lives_ok`; anon đọc inquiries: 0 dòng; staff đọc: ≥ 1.
  - Review: A tạo review `is_approved = true`: `throws_ok(..., '42501')`; anon chỉ thấy review đã duyệt.
  - Notifications: A không insert được (`42501`); A cập nhật `read_at` của mình: 1 dòng; A cập nhật `type`: `throws_ok(..., '42501')`.
- [x] **Step 2: Chạy.** Expected: FAIL.
- [x] **Step 3:** Viết migration (nhớ `create extension if not exists btree_gist with schema extensions` đã có ở Task 3; chỉ mục cho mọi FK và cho `test_drive_bookings(user_id)`).
- [x] **Step 4: Chạy.** Expected: PASS toàn bộ tệp test.
- [x] **Step 5: Commit** `feat(db): favorites, configs, test drives, inquiries, reviews, notifications`.

## Task 7: Đơn, thanh toán, webhook, cấu hình hệ thống (6 giờ)

**Files:**
- Create: `supabase/migrations/<ts>_orders_payments.sql`, `supabase/tests/40_orders.test.sql`, `supabase/seeds/01_settings.sql`

**Interfaces:**
- Consumes: `cars`, `profiles`, `saved_configs`, `private.is_staff()`, `private.is_admin()`.
- Produces:
  - `orders` (chỉ mục duy nhất có điều kiện `orders_one_active_per_car`), `payments`, `webhook_events`, `app_settings`.
  - Trigger `orders_sync_car_status` (AFTER INSERT OR UPDATE OF status on `orders`) gọi `private.sync_car_status()`: `pending_payment → holding`, `deposit_paid → reserved`, `completed → sold`, `cancelled | expired | refunded → available` (chỉ khi xe đang `holding` hoặc `reserved`, để không ghi đè `sold` do nhân viên đặt tay).
  - Seed `app_settings`: `deposit_rate = 0.05`, `hold_minutes = 15`, `chat_max_message_chars = 1000`, `chat_bot_requests_per_hour = 20` (hai giá trị chat là đề xuất, chốt ở GĐ5).

- [x] **Step 1: Viết test thất bại** `40_orders.test.sql` (tạo đơn bằng vai `postgres`, tương đương service role):
  - Tạo đơn `pending_payment` cho xe X → `cars.status = 'holding'`.
  - Tạo đơn thứ hai `pending_payment` cho xe X: `throws_ok(..., '23505')` (FR-44).
  - Đơn đầu chuyển `expired` → xe `available`; tạo đơn mới cho xe X: `lives_ok`.
  - Đơn chuyển `deposit_paid` → xe `reserved`; `completed` → `sold`.
  - `pending_payment` không có `expires_at`: `throws_ok(..., '23514')`; `deposit_amount > total_price`: `throws_ok(..., '23514')`.
  - Khách A: đọc được đơn và payment của mình, đọc đơn khách B: 0 dòng; insert `orders`: `throws_ok(..., '42501')`; insert `payments`: `throws_ok(..., '42501')`.
  - Khách A/staff/admin: `select count(*) from webhook_events` → `throws_ok(..., '42501')` (không GRANT).
  - anon đọc `app_settings`: thấy `deposit_rate`; staff update `app_settings`: 0 dòng; admin update: 1 dòng.
  - `webhook_events` trùng `(provider, event_id)`: `throws_ok(..., '23505')`.
- [x] **Step 2: Chạy.** Expected: FAIL.
- [x] **Step 3:** Viết migration và seed.
- [x] **Step 4: Chạy.** Expected: PASS.
- [x] **Step 5: Commit** `feat(db): orders, payments, webhook idempotency and car status trigger`.

## Task 8: Chat, tỷ giá, nhật ký (4 giờ)

**Files:**
- Create: `supabase/migrations/<ts>_chat_rates_audit.sql`, `supabase/tests/50_chat_rates_audit.test.sql`

**Interfaces:**
- Produces: `conversations`, `messages`, `exchange_rates`, `audit_logs` theo ma trận; `messages` và `notifications` thêm vào publication `supabase_realtime` (dùng ở GĐ5, RLS áp cho Realtime).
- Thêm vào `00_rls_coverage.test.sql`: `select is((select count(*)::int from pg_tables where schemaname = 'public'), 22, 'schema has the 22 SRS tables');`

- [x] **Step 1: Viết test thất bại:**
  - Khách A mở hội thoại `kind = 'staff'` của mình: `lives_ok`; mở hội thoại với `customer_id` của B: `throws_ok(..., '42501')`.
  - Khách A gửi message vào hội thoại của mình với `sender_type = 'customer'`: `lives_ok`; với `sender_type = 'staff'`: `throws_ok`; vào hội thoại của B: `throws_ok`.
  - Khách B đọc message của A: 0 dòng; staff đọc: ≥ 1; staff gửi `sender_type = 'staff'`: `lives_ok`.
  - Message rỗng `''`: `throws_ok(..., '23514')`.
  - anon đọc `exchange_rates`: `lives_ok`; khách A insert `exchange_rates`: `throws_ok(..., '42501')`.
  - `audit_logs` (GRANT select cho `authenticated`, policy chỉ admin): staff đếm = 0; admin đếm ≥ 1 (dòng tạo bằng `postgres`).
  - `00_`: đếm bảng = 22.
- [x] **Step 2: Chạy.** Expected: FAIL.
- [x] **Step 3:** Viết migration.
- [x] **Step 4: Chạy** `pnpm db:reset && pnpm db:test`. Expected: PASS mọi tệp; 0 lỗi RLS (cổng G1).
- [x] **Step 5: Commit** `feat(db): conversations, messages, exchange rates and audit logs`.

## Task 9: Seed danh mục và kiểu TypeScript sinh tự động (3 giờ)

**Files:**
- Create: `supabase/seeds/02_catalog.sql`, `src/types/database.ts`, `scripts/check-db-types.mjs`
- Modify: `package.json` (`db:types` = `supabase gen types typescript --local > src/types/database.ts`; `db:types:check` = so sánh đầu ra với tệp đã commit), `ci.yml` job `database`

**Interfaces:**
- Produces: kiểu `Database` export từ `src/types/database.ts`; `Tables<'profiles'>`, `Enums<'user_role'>` dùng ở các task sau.

- [x] **Step 1:** Viết `02_catalog.sql`: 5 hãng, 5 mẫu, 5 xe `is_published = true` (đánh dấu demo trong `description`: "Dữ liệu mẫu" / "Sample data"), `car_specs` cho mỗi xe, 3 tuỳ chọn mỗi loại cho mỗi mẫu (`body_paint`, `wheel_rim`, `interior_main`), `showroom_slots` xếp thành hàng cách nhau 6 m trên trục X, 2 dòng `exchange_rates` (USD, EUR, `source = 'seed'`). `glb_url` để `null`.
- [x] **Step 2: Chạy** `pnpm db:reset`. Expected: không lỗi; `select count(*) from cars` = 5.
- [x] **Step 3:** `pnpm db:types`, viết `scripts/check-db-types.mjs` (sinh ra tệp tạm, so với `src/types/database.ts`, thoát mã 1 kèm thông báo "run pnpm db:types" nếu khác). Thêm `pnpm db:types:check` vào job `database`.
- [x] **Step 4: Chạy** `pnpm db:types:check`. Expected: thoát 0.
- [x] **Step 5: Commit** `feat(db): demo catalog seed and generated database types`.

## Task 10: Song ngữ với next-intl (4 giờ)

**Files:**
- Create: `src/i18n/routing.ts`, `src/i18n/request.ts`, `src/i18n/navigation.ts`, `src/global.d.ts`, `messages/vi.json`, `messages/en.json`, `src/lib/i18n-text.ts`, `src/components/locale-switcher.tsx`
- Modify: `src/proxy.ts`, `next.config.ts`, `eslint.config.mjs`, chuyển `src/app/layout.tsx` → `src/app/[locale]/layout.tsx` + `page.tsx`
- Test: `tests/unit/messages.test.ts`, `tests/unit/i18n-text.test.ts`

**Interfaces:**
- Produces:
  - `routing = defineRouting({ locales: ['vi', 'en'], defaultLocale: 'vi', localePrefix: 'as-needed' })`; kiểu `Locale = (typeof routing.locales)[number]`.
  - `Link`, `redirect`, `usePathname`, `useRouter`, `getPathname` từ `src/i18n/navigation.ts`.
  - `type I18nText = { vi: string; en: string }`; `pickLocale(text: I18nText | null, locale: Locale): string` – trả bản của `locale`, rỗng thì lùi về `vi`, `null` thì trả `''`.
  - `src/proxy.ts`: chạy `createMiddleware(routing)` của next-intl trước, rồi `updateSession(request, response)` trên chính response đó; `matcher` loại trừ thêm `api`, `auth`.

- [x] **Step 1: Viết test thất bại:**
  - `messages.test.ts`: tập khoá phẳng (`a.b.c`) của `vi.json` bằng tập khoá của `en.json`; không giá trị nào là chuỗi rỗng.
  - `i18n-text.test.ts`: `pickLocale({vi:'Xin chào', en:'Hello'}, 'en') === 'Hello'`; `pickLocale({vi:'Xin chào', en:''}, 'en') === 'Xin chào'`; `pickLocale(null, 'vi') === ''`.
- [x] **Step 2: Chạy.** Expected: FAIL.
- [x] **Step 3:** Cài `next-intl@4` (bản hỗ trợ Next 16, ≥ 4.4), cấu hình theo tài liệu hiện hành cho `proxy.ts`; khai báo `AppConfig` (`Locale`, `Messages`) trong `src/global.d.ts` để khoá dịch được kiểm kiểu. Viết `pickLocale`, `LocaleSwitcher` (giữ nguyên đường dẫn khi đổi ngôn ngữ).
- [x] **Step 4:** Lint chặn chuỗi ghi cứng: thêm `eslint-plugin-i18next`, quy tắc `i18next/no-literal-string` mức `error`, `mode: 'jsx-only'`, áp cho `src/app/**` và `src/components/**`, bỏ qua `src/components/ui/**` (shadcn sinh ra).
- [x] **Step 5: Chạy** `pnpm test && pnpm lint && pnpm build`. Expected: PASS; mở `http://localhost:3000/` thấy tiếng Việt, `/en` thấy tiếng Anh; viết thử `<p>Hello</p>` trong một page thì `pnpm lint` báo lỗi (xoá đi sau khi thử).
- [x] **Step 6: Commit** `feat(i18n): next-intl routing, message parity test and literal-string lint`.

## Task 11: Luồng xác thực (7 giờ)

**Files:**
- Create: `src/lib/auth/safe-next.ts`, `src/lib/auth/consent.ts`, `src/lib/action-result.ts`, `src/lib/validation/auth.ts`, `src/app/[locale]/(auth)/login/page.tsx` + `actions.ts`, `src/app/[locale]/(auth)/register/page.tsx` + `actions.ts`, `src/app/[locale]/(auth)/reset/page.tsx` + `actions.ts`, `src/app/[locale]/(auth)/reset/update/page.tsx` + `actions.ts`, `src/app/[locale]/account/consent/page.tsx` + `actions.ts`, `src/app/[locale]/account/layout.tsx`, `src/app/[locale]/privacy/page.tsx`, `src/app/[locale]/terms/page.tsx`, `src/app/auth/callback/route.ts`, `src/app/auth/confirm/route.ts`, `src/app/auth/signout/route.ts`
- Modify: `messages/*.json`
- Test: `tests/unit/safe-next.test.ts`, `tests/unit/auth-validation.test.ts`, `tests/unit/consent.test.ts`

**Interfaces:**
- Consumes: `createServerSupabase`, `publicEnv.NEXT_PUBLIC_SITE_URL`, `routing`.
- Produces:
  - `safeNextPath(next: string | null | undefined, fallback?: string): string` – chỉ chấp nhận đường dẫn bắt đầu bằng một `/` duy nhất, không chứa `\`, không có scheme; mặc định `fallback = '/'`.
  - `CURRENT_TERMS_VERSION = '2026-12'` và `needsConsent(profile: { terms_version: string | null }): boolean` trong `consent.ts`.
  - Zod: `registerSchema` `{ email: email, password: string min 8 max 72, fullName: string trim 1–100, acceptTerms: literal(true) }`; `loginSchema` `{ email, password min 1 }`; `resetRequestSchema` `{ email }`; `newPasswordSchema` `{ password min 8 max 72, confirm }` với refine `password === confirm`.
  - Kiểu kết quả chung cho Server Action: `type ActionResult<E extends string = string> = { ok: true } | { ok: false; error: E }` trong `src/lib/action-result.ts`.
  - `/auth/callback?code=…&next=…` → `exchangeCodeForSession`; `/auth/confirm?token_hash=…&type=signup|recovery|email_change&next=…` → `verifyOtp`; cả hai lỗi thì về `/login?error=auth`. Recovery luôn về `/reset/update`.

- [x] **Step 1: Viết test thất bại:**
  - `safe-next.test.ts`: `'/account/profile'` → giữ nguyên; `'/en/account'` → giữ nguyên; `'https://evil.com'`, `'//evil.com'`, `'/\\evil.com'`, `'javascript:alert(1)'`, `''`, `null` → `'/'`.
  - `auth-validation.test.ts`: `registerSchema` từ chối `acceptTerms: false`, mật khẩu 7 ký tự, email sai; chấp nhận dữ liệu hợp lệ và trim `fullName`. `newPasswordSchema` từ chối khi hai mật khẩu khác nhau.
  - `consent.test.ts`: `needsConsent({ terms_version: null }) === true`; `needsConsent({ terms_version: '2025-01' }) === true`; `needsConsent({ terms_version: CURRENT_TERMS_VERSION }) === false`.
- [x] **Step 2: Chạy.** Expected: FAIL.
- [x] **Step 3:** Viết `safeNextPath`, `needsConsent`, schema Zod.
- [x] **Step 4: Chạy lại.** Expected: PASS.
- [x] **Step 5:** Trang và Server Action (form shadcn `Form` + `react-hook-form` + Zod, mọi chuỗi qua `useTranslations`):
  - `/register`: `signUp` với `options.data = { full_name, terms_version: CURRENT_TERMS_VERSION }` và `emailRedirectTo = <site>/auth/callback?next=/account/profile`. Luôn hiện "kiểm tra email" kể cả khi email đã tồn tại (Supabase không tiết lộ).
  - `/login`: email/mật khẩu (`signInWithPassword`); nút Google (`signInWithOAuth({ provider: 'google', options: { redirectTo: <site>/auth/callback?next=… } })`). Lỗi "Email not confirmed" hiện thông báo riêng kèm nút gửi lại (`auth.resend`).
  - `/reset`: `resetPasswordForEmail(email, { redirectTo: <site>/auth/callback?next=/reset/update })`; luôn hiện cùng một thông báo.
  - `/reset/update`: `updateUser({ password })`, yêu cầu đang có phiên.
  - `account/layout.tsx`: không đăng nhập → `redirect('/login?next=…')`; `needsConsent(profile)` → `redirect('/account/consent')` (trừ chính trang consent).
  - `/account/consent`: checkbox đồng ý, action cập nhật `terms_accepted_at = now()`, `terms_version = CURRENT_TERMS_VERSION`.
  - `/privacy`, `/terms`: văn bản nháp ghi rõ "Bản nháp – chưa có hiệu lực pháp lý", hoàn thiện ở GĐ6.
  - `/auth/signout`: POST, `signOut()`, về `/`.
- [x] **Step 6: Kiểm tra tay** trên local: đăng ký → mở email ở Mailpit → bấm liên kết → vào `/account/profile`; đăng nhập sai mật khẩu hiện lỗi đã dịch; đặt lại mật khẩu đi trọn vòng. Google kiểm ở Task 15 (cần OAuth client thật).
- [x] **Step 7: Commit** `feat(auth): register, login, Google OAuth, email confirm, password reset, consent gate`.

## Task 12: Vận hành – keepalive, sao lưu, khôi phục, triển khai migration (5 giờ)

**Files:**
- Create: `src/lib/cron.ts`, `src/app/api/cron/keepalive/route.ts`, `.github/workflows/keepalive.yml`, `.github/workflows/backup.yml`, `.github/workflows/restore-drill.yml`, `.github/workflows/db-deploy.yml`, `scripts/backup/encrypt-check.sh`, `docs/runbooks/backup-restore.md`
- Test: `tests/unit/cron.test.ts`, `tests/unit/keepalive-route.test.ts`

**Interfaces:**
- Consumes: `createAdminSupabase`, `serverEnv().CRON_SECRET`.
- Produces:
  - `verifyCronSecret(request: Request, secret: string): boolean` – đọc header `x-cron-secret`, so sánh thời gian hằng (`crypto.timingSafeEqual`, khác độ dài trả `false`).
  - `POST /api/cron/keepalive` → 401 nếu sai secret; 200 `{ ok: true, at: ISOString }` sau khi `select key from app_settings limit 1` thành công; 503 nếu truy vấn lỗi.

- [x] **Step 1: Viết test thất bại:**
  - `cron.test.ts`: đúng secret → `true`; sai, thiếu header, khác độ dài → `false`.
  - `keepalive-route.test.ts` (mock `createAdminSupabase`): không header → 401; đúng secret + DB trả dữ liệu → 200 và `ok: true`; đúng secret + DB trả lỗi → 503.
- [x] **Step 2: Chạy.** Expected: FAIL.
- [x] **Step 3:** Viết `verifyCronSecret` và route.
- [x] **Step 4: Chạy.** Expected: PASS.
- [x] **Step 5:** `keepalive.yml`: `schedule: cron '17 2 * * *'` + `workflow_dispatch`; bước 1 `curl --fail-with-body -X POST -H "x-cron-secret: $CRON_SECRET" $DEMO_SITE_URL/api/cron/keepalive`; bước 2 ping project dev trực tiếp: `curl --fail-with-body "$DEV_SUPABASE_URL/rest/v1/app_settings?select=key&limit=1" -H "apikey: $DEV_PUBLISHABLE_KEY"`. Lỗi thì workflow đỏ (GitHub gửi email cho chủ repo).
- [x] **Step 6:** `backup.yml`: `schedule: cron '43 19 * * *'` (02:43 giờ Việt Nam) + `workflow_dispatch`; cài Supabase CLI ghim phiên bản; `supabase db dump --db-url "$DEMO_DB_URL" -f roles.sql --role-only`, rồi schema, rồi `--data-only` (kiểm cờ bằng `supabase db dump --help`). `DEMO_DB_URL` là **chuỗi Session pooler (IPv4)** vì runner GitHub không có IPv6. Nén `tar czf` rồi mã hoá `gpg --batch --symmetric --cipher-algo AES256 --passphrase "$BACKUP_PASSPHRASE"`; chạy `scripts/backup/encrypt-check.sh <tệp>` (thoát 1 nếu `file` báo không phải dữ liệu mã hoá hoặc `zgrep -q 'CREATE TABLE'` tìm thấy chữ rõ); `actions/upload-artifact` với `retention-days: 14`, tên `db-backup-<ngày>`. Chỉ tải lên tệp `.gpg`.
- [x] **Step 7:** `restore-drill.yml` (`workflow_dispatch`): tải artifact mới nhất (`gh run download`), giải mã, `supabase start`, nạp roles → schema → data bằng `psql`, rồi kiểm `select count(*) from public.cars` > 0 và đếm bảng `public` = 22.
- [x] **Step 8:** `db-deploy.yml` (`workflow_dispatch`, input `target: dev|demo`, dùng GitHub Environments `dev` và `demo`, `demo` bắt buộc người duyệt): `supabase link --project-ref`, `supabase db push` (thêm cờ xác nhận không tương tác theo `--help` của CLI v3), `SUPABASE_ACCESS_TOKEN` là **token cá nhân có phạm vi** chỉ 2 project này.
- [x] **Step 9:** `docs/runbooks/backup-restore.md`: danh sách secret cần tạo (`DEMO_DB_URL`, `BACKUP_PASSPHRASE` – lưu thêm ở trình quản lý mật khẩu, mất là mất bản sao lưu, `CRON_SECRET`, `SUPABASE_ACCESS_TOKEN`…); cách khôi phục tay lên project dev; lưu ý pg_dump không chứa tệp Storage (ảnh đại diện) – sao lưu Storage làm ở GĐ2 khi có GLB; GitHub tắt workflow định kỳ sau 60 ngày repo không hoạt động và cách bật lại; lịch thử khôi phục mỗi quý (NFR-08).
- [x] **Step 10: Commit** `feat(ops): keepalive endpoint, encrypted daily backups, restore drill and db deploy workflows`.

## Task 13: Trang hồ sơ và ảnh đại diện (4 giờ)

**Files:**
- Create: `supabase/migrations/<ts>_avatars_bucket.sql`, `supabase/tests/60_storage_avatars.test.sql`, `src/lib/validation/profile.ts`, `src/app/[locale]/account/profile/page.tsx`, `actions.ts`, `src/components/account/avatar-upload.tsx`, `src/lib/auth/current-user.ts`, `src/lib/auth/roles.ts`
- Test: `tests/unit/profile-validation.test.ts`, `tests/unit/roles.test.ts`

**Interfaces:**
- Produces:
  - Bucket `avatars`: `public = true`, `file_size_limit = 2 MB`, `allowed_mime_types = ['image/jpeg','image/png','image/webp']`; đường dẫn `{uid}/avatar.<ext>`; policy trên `storage.objects` cho `authenticated` INSERT + SELECT + UPDATE + DELETE khi `(storage.foldername(name))[1] = (select auth.uid())::text` (upsert cần cả ba quyền I/S/U).
  - `type UserRole = Enums<'user_role'>`; `hasRole(actual: UserRole | null, min: UserRole): boolean` với thứ bậc `customer < staff < admin`.
  - `getCurrentUser(): Promise<{ id: string; email: string; role: UserRole; profile: Tables<'profiles'> } | null>` – `getClaims()` rồi đọc `profiles` của `sub`.
  - `profileSchema`: `{ fullName: string trim 1–100, phone: string regex '^\+?[0-9]{9,15}$' hoặc rỗng → null, locale: 'vi' | 'en' }`.
  - Server Actions: `updateProfile(input): Promise<ActionResult<'invalid' | 'unauthenticated'>>`, `changePassword(input): Promise<ActionResult<'invalid' | 'unauthenticated' | 'weak_password'>>`.

- [x] **Step 1: Viết test thất bại:**
  - `roles.test.ts`: `hasRole('admin','staff') === true`; `hasRole('customer','staff') === false`; `hasRole(null,'customer') === false`.
  - `profile-validation.test.ts`: phone `'0912345678'` và `'+84912345678'` hợp lệ; `'abc'`, `'12'` không hợp lệ; phone `''` thành `null`; `fullName` toàn khoảng trắng bị từ chối.
  - `60_storage_avatars.test.sql`: khách A ghi `avatars/<uid A>/avatar.webp`: `lives_ok`; ghi vào thư mục của B: `throws_ok(..., '42501')`.
- [x] **Step 2: Chạy.** Expected: FAIL.
- [x] **Step 3:** Viết migration bucket, `roles.ts`, `current-user.ts`, schema, actions, trang (form hồ sơ, tải ảnh bằng client trình duyệt rồi lưu `avatar_url` có tham số `?v=<timestamp>` để phá cache, form đổi mật khẩu).
- [x] **Step 4: Chạy** `pnpm test && pnpm db:reset && pnpm db:test`. Expected: PASS.
- [x] **Step 5: Commit** `feat(account): profile editing, avatar upload and password change`.

## Task 14: Quản lý người dùng cho admin (5 giờ)

**Files:**
- Create: `src/app/[locale]/admin/layout.tsx`, `src/app/[locale]/admin/users/page.tsx`, `src/app/[locale]/admin/users/actions.ts`, `src/lib/admin/set-user-role.ts`, `src/lib/audit.ts`
- Test: `tests/unit/set-user-role.test.ts`

**Interfaces:**
- Consumes: `getCurrentUser`, `hasRole`, `createAdminSupabase`, `ActionResult`.
- Produces:
  - `writeAudit(db: SupabaseClient<Database>, entry: { actorId: string; action: string; entity: string; entityId?: string; details?: Json }): Promise<void>`.
  - `setUserRole(deps: { db: SupabaseClient<Database>; actor: { id: string; role: UserRole } }, input: { userId: string; role: UserRole }): Promise<ActionResult<'forbidden' | 'self_change' | 'last_admin' | 'not_found' | 'invalid'>>` – logic thuần có thể test; Server Action `setUserRoleAction(formData)` chỉ lấy `actor` từ `getCurrentUser()` rồi gọi hàm này với client admin. Ghi `audit_logs` với `action = 'user.role_changed'`, `details = { from, to }`. Lỗi DB `last_admin` (từ trigger Task 5) ánh xạ sang `error: 'last_admin'`.
  - `admin/layout.tsx`: `!hasRole(user.role, 'staff')` → `notFound()` (không lộ sự tồn tại của trang quản trị); `admin/users/page.tsx` yêu cầu `admin`, ngược lại `notFound()`.
  - Trang `/admin/users`: bảng (email, họ tên, vai trò, ngày tạo), tìm theo email/họ tên (`ilike`), phân trang 20 dòng, đọc bằng client thường (RLS cho staff đọc `profiles`), đổi vai trò bằng `Select` + nút xác nhận.

- [x] **Step 1: Viết test thất bại** `set-user-role.test.ts` (client Supabase giả lập bằng `vi.fn()`):
  - actor `staff` → `{ ok: false, error: 'forbidden' }`, không gọi update.
  - actor admin đổi chính mình → `'self_change'`.
  - `userId` không phải UUID hoặc `role` ngoài enum → `'invalid'`.
  - update trả 0 dòng → `'not_found'`.
  - update ném lỗi có message chứa `last_admin` → `'last_admin'`.
  - thành công → `{ ok: true }` và `writeAudit` được gọi với `action: 'user.role_changed'`, `details: { from: 'customer', to: 'staff' }`.
- [x] **Step 2: Chạy.** Expected: FAIL.
- [x] **Step 3:** Viết `writeAudit`, `setUserRole`, action, layout, trang.
- [x] **Step 4: Chạy** `pnpm test`. Expected: PASS.
- [x] **Step 5: Kiểm tra tay:** đăng nhập `admin@showroom.test` cấp `staff` cho khách A → đăng nhập khách A vào được `/admin` nhưng `/admin/users` trả 404; `audit_logs` có 1 dòng.
- [x] **Step 6: Commit** `feat(admin): user list and role management with audit log`.

## Task 15: E2E, quét bundle và cổng CI đầy đủ (4 giờ)

**Files:**
- Create: `playwright.config.ts`, `e2e/helpers/mailpit.ts`, `e2e/auth.spec.ts`, `e2e/access-control.spec.ts`, `scripts/check-client-bundle.mjs`
- Modify: `.github/workflows/ci.yml` (job `e2e` sau `database`, bước quét bundle trong `quality`)

**Interfaces:**
- Produces: `getLatestEmailLink(to: string): Promise<string>` trong `e2e/helpers/mailpit.ts` (gọi API Mailpit của Supabase local, cổng lấy từ `supabase status`).

- [x] **Step 1: Viết test E2E** (một phần kịch bản SRS 11.2 số 2 và 10 thuộc phạm vi GĐ1):
  - `auth.spec.ts` › "đăng ký, xác minh email, đăng nhập, sửa hồ sơ": điền `/register` với email ngẫu nhiên → thấy thông báo kiểm tra email → mở liên kết từ Mailpit → ở `/account/profile` → đổi họ tên → tải lại vẫn thấy họ tên mới.
  - `auth.spec.ts` › "đổi ngôn ngữ giữ đường dẫn": ở `/login` bấm EN → URL là `/en/login`, tiêu đề là bản tiếng Anh.
  - `access-control.spec.ts` › "khách thường không vào được quản trị": đăng nhập `khach.a@showroom.test` → `/admin/users` trả 404; chưa đăng nhập vào `/account/profile` → chuyển về `/login?next=%2Faccount%2Fprofile`.
  - `access-control.spec.ts` › "khách không đọc được hồ sơ người khác qua API": dùng `@supabase/supabase-js` với publishable key, đăng nhập khách A, `from('profiles').select()` trả đúng 1 dòng; `update({ role: 'admin' })` trả lỗi.
- [x] **Step 2: Chạy** `pnpm exec playwright test`. Expected: PASS (sửa lỗi phát sinh ở task gốc trước khi tiếp).
- [x] **Step 3:** `scripts/check-client-bundle.mjs`: duyệt `.next/static/**/*.js`, thoát 1 nếu tìm thấy `sb_secret_`, `service_role`, hoặc giá trị thật của `SUPABASE_SECRET_KEY`/`CRON_SECRET` khi các biến này có mặt. Chạy sau `pnpm build` trong job `quality`.
- [x] **Step 4: Chạy** `pnpm build && node scripts/check-client-bundle.mjs`. Expected: "client bundle clean", thoát 0.
- [x] **Step 5:** Thêm job `e2e` vào `ci.yml` (Supabase local + `pnpm build && pnpm start` + `playwright test --trace off`), đặt là check bắt buộc của `main`.
- [x] **Step 6: Commit** `test(e2e): auth and access-control flows, client bundle secret scan`.

## Task 16: Dựng môi trường dev/demo và nghiệm thu cổng G1 (4 giờ, phần lớn thao tác tay)

**Files:**
- Modify: `docs/runbooks/environments.md`, `README.md` (tạo mới: cách chạy local, lệnh, trạng thái G1)

Không có mã mới; task này nối các phần trên vào hạ tầng thật và kiểm từng tiêu chí của G1.

- [ ] **Step 1:** Tạo 2 project Supabase Free `showroom-dev` và `showroom-demo` (region Singapore). Bật Google provider (OAuth client trên Google Cloud, redirect `https://<ref>.supabase.co/auth/v1/callback`), đặt Site URL và Redirect URLs (`<site>/auth/callback`, `<site>/auth/confirm`, và wildcard preview của Vercel cho project dev).
  > Chưa xong (2026-12-10): đã tạo `showroom-dev` (Seoul) và `showroom-demo` (Tokyo); Google provider chưa bật.
- [x] **Step 2:** Cấu hình SMTP riêng cho demo bằng một dịch vụ có gói miễn phí (chọn khi làm, ghi hạn mức vào `environments.md` – NFR-13); sau đó sửa mẫu email xác nhận/đặt lại mật khẩu sang dạng `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=…` để liên kết mở được trên thiết bị khác (PKCE `code` chỉ chạy trên cùng trình duyệt đã đăng ký).
  > Xong (2026-12-12): Gmail SMTP (App Password, ~500 thư/ngày); đã dán mẫu xác nhận và đặt lại mật khẩu.
- [x] **Step 3:** Chạy `db-deploy.yml` với `dev`, rồi `demo`. Nạp `01_settings.sql` và `02_catalog.sql` lên demo bằng `psql` (không nạp `90_test_users.sql`). Tạo tài khoản admin thật bằng cách đăng ký rồi chạy một lần `update profiles set role = 'admin' where email = …` trong SQL Editor; ghi vào runbook.
- [x] **Step 4:** Tạo project Vercel từ repo, biến môi trường Production = demo, Preview = dev; xác nhận mỗi PR có URL preview.
- [x] **Step 5:** Tạo GitHub Secrets/Environments theo runbook; chạy tay `keepalive.yml` và `backup.yml`. Expected: cả hai xanh, artifact `.gpg` có trong run.
- [x] **Step 6:** Chạy `restore-drill.yml`. Expected: xanh. Sau đó khôi phục tay bản đó lên project dev theo runbook (yêu cầu của G1), kiểm đếm bảng = 22 và số xe = 5.
  > Xong (2026-12-10): `restore-drill.yml` xanh (5 xe, 22 bảng); khôi phục lên dev bằng `restore-to-dev.yml` (5 xe, 45 tuỳ chọn).
- [ ] **Step 7: Nghiệm thu G1** – ghi kết quả từng dòng vào `README.md`:
  > Một phần (2026-12-12): đăng ký và xác minh email trên demo đã chạy; còn đăng nhập Google.
  - 100% bảng bật RLS, 0 lỗi pgTAP → link run CI xanh.
  - Đăng ký, xác minh email, đăng nhập Google chạy trên demo → làm tay trên URL demo.
  - Khôi phục được một bản pg_dump lên project dev → Step 6.
  - Không có secret key trong bundle trình duyệt → bước quét bundle trong CI.
- [x] **Step 8: Commit** `docs: environments runbook and G1 acceptance record`.

---

## Thứ tự thực hiện

Task 1 → 2 → 3 → **5** → 4 → 6 → 7 → 8 → 9 → 10 → 11 → 12 → 13 → 14 → 15 → 16. (Task 5 trước Task 4 vì `catalog` dùng `private.is_staff()` đọc bảng `profiles`.) Task 12 có thể làm ngay sau Task 9 nếu muốn bản sao lưu chạy sớm (giảm rủi ro R3).

## Truy vết yêu cầu

| Yêu cầu | Task |
| --- | --- |
| FR-20 đăng ký, đăng nhập, Google, xác minh email | 11, 15, 16 |
| FR-21 quên/đặt lại mật khẩu | 11 |
| FR-22 hồ sơ, ảnh đại diện, đổi mật khẩu | 13 |
| FR-70 giao diện và nội dung song ngữ | 3 (`i18n_text`), 10 |
| FR-94 cấp/thu hồi vai trò | 5 (guard), 14 |
| NFR-04 RLS 100%, không lộ secret | 3–8, 13, 15 |
| NFR-07 chống tạm dừng DB | 12 |
| NFR-08 sao lưu hằng ngày, giữ 14 ngày, thử khôi phục | 12, 16 |
| NFR-11 chuỗi qua tệp dịch | 10 |
| NFR-12 TypeScript, lint, migration có phiên bản, CI chặn merge | 1, 3, 9, 15 |
| NFR-14 (chuẩn bị) đồng ý khi đăng ký | 5, 11 |
| SRS 6.4 ràng buộc: một đơn đang xử lý/xe, không trùng lịch, trigger trạng thái xe | 6, 7 |
