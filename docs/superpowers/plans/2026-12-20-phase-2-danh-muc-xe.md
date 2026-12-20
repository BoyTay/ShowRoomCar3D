# Giai đoạn 2 – Danh mục xe và quản trị nội dung – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Nhân viên đưa được xe thật (thông số, mô tả vi/en, ảnh, video, panorama, GLB đã chuẩn hoá kèm giấy phép) lên hệ thống; khách tìm, lọc, xem chi tiết, lưu yêu thích ở giao diện 2D và thấy giá quy đổi USD/EUR để tham khảo.

**Architecture:** Bảng danh mục và RLS đã có từ GĐ1; GĐ2 thêm một migration (bucket Storage, ràng buộc giấy phép, cột ghi nguồn ảnh, view `car_cards`). Trang công khai là Server Component đọc Supabase bằng publishable key; admin ghi bằng Server Action với client theo phiên (RLS "staff write" quyết định quyền), `audit_logs` ghi bằng client admin. Tệp đi thẳng từ trình duyệt lên Storage bằng signed upload URL; máy chủ tải lại tệp để kiểm (magic bytes, kích thước ảnh, `inspectGlb`) trước khi ghi URL. Nén GLB chạy bằng script trên máy, không chạy trên Vercel. Tỷ giá lấy mỗi ngày từ open.er-api.com qua một adapter, cron là GitHub Actions gọi Route Handler như keepalive.

**Tech Stack:** Next.js 16.5 (`cacheComponents`, `proxy.ts`), TypeScript strict, Tailwind v4 + shadcn/ui, next-intl 4, `@supabase/supabase-js` + `@supabase/ssr`, Zod 4, Vitest, Playwright + `@axe-core/playwright`, pgTAP, Supabase CLI 3.5.0, `@gltf-transform/core|functions|extensions` 4.5 + `meshoptimizer` + `sharp` (chỉ script, devDependencies), `three` 0.187 (trình xem panorama), npm, GitHub Actions, Vercel Hobby.

**Spec:** `docs/superpowers/specs/2026-12-20-phase-2-danh-muc-xe-design.md` (đọc trước, nhất là mục 3, 5, 6); SRS ở gốc repo (mục 3.2, 3.8, 3.10, 8.3, 9.2, 9.3); kế hoạch tổng https://claude.ai/artifact/EpqzkXUTE9MoC29PZRNTGr mục "Giai đoạn 2"; quyết định GĐ1 `docs/superpowers/plans/2026-12-09-phase-1-rulings.md`.

**Yêu cầu phủ:** FR-10, FR-11, FR-12, FR-23, FR-72, FR-73, FR-90, FR-91 · NFR-03, NFR-10 · đi kèm SRS 9.2 (giấy phép mô hình), 9.3 (không liên kết hãng).

**Ngân sách thời gian:** ≈ 72 giờ (ghi ở tiêu đề mỗi task), khoảng 3,5 tuần ở mức 20 giờ/tuần, nhỉnh hơn ước tính 3 tuần của kế hoạch tổng vì thêm kiểm tra tệp phía máy chủ và giấy phép ảnh. Nếu cần cắt: Task 8 (panorama) dời sang GĐ3 cùng three.js; Task 12 bỏ phần sửa tuỳ chọn cấu hình (giữ seed) sang GĐ5.

---

## Quyết định đã chốt

| Điểm | Chốt | Nguồn |
| --- | --- | --- |
| Nguồn tỷ giá | open.er-api.com (Open Access), gọi gốc USD, tính `rate_per_vnd = rates[X] / rates.VND`; bắt buộc link "Rates By Exchange Rate API" tới https://www.exchangerate-api.com | chủ dự án, 2026-12-20 |
| Ngoại tệ hiển thị | USD, EUR (`app_settings.display_currencies`) | chủ dự án, 2026-12-20 |
| Xe ban đầu | 5 xe hãng thật như seed, dòng "dữ liệu minh hoạ, không liên kết với hãng" trên mọi trang công khai; mô hình CC-BY-4.0/CC0 từ Sketchfab, ảnh từ Wikimedia Commons | chủ dự án, 2026-12-20 |
| Nén GLB | Meshopt + texture WebP, chạy bằng script trên máy | spec mục 4.1, 5.5 |
| Cách thực hiện | Subagent-driven: mỗi task một subagent làm và một reviewer kiểm trước khi sang task sau | chủ dự án, 2026-12-20 |

## Global Constraints

- Mọi ràng buộc trong "Global Constraints" của kế hoạch GĐ1 vẫn áp dụng (RLS 100%, GRANT tường minh, `getClaims()`, hàm `SECURITY DEFINER` chỉ trong `private`, policy UPDATE có cả `USING` và `WITH CHECK`, tiền là `bigint` VND, chuỗi qua `messages/*.json`, `import 'server-only'` cho mã dùng secret key).
- Đọc tài liệu Next trong `node_modules/next/dist/docs/` trước khi viết trang/Server Action (AGENTS.md); đặc biệt `searchParams`, `cookies()`, Server Actions, `cacheComponents` và Suspense.
- Tiền: lưu và tính bằng VND (FR-73). Ngoại tệ chỉ là con số hiển thị, luôn kèm chữ "tham khảo"/"approx." và thời điểm cập nhật tỷ giá (FR-72).
- Tệp: chỉ nhận `.glb`, `.webp`, `.jpg`/`.jpeg`, `.mp4` (SRS 9.5). Giới hạn theo loại: GLB 10 MB, ảnh 5 MB, panorama 10 MB (2:1, ≤ 8192×4096), video 30 MB. Kiểm bằng magic bytes ở máy chủ, không tin phần mở rộng hay MIME của trình duyệt.
- GLB đạt quy ước SRS 8.3: GLB 2.0, có `EXT_meshopt_compression` hoặc `KHR_draco_mesh_compression`, texture ≤ 2048×2048, không camera/đèn, có material `body_paint` (cảnh báo nếu thiếu `wheel_rim`, `interior_main`).
- Không xe công khai nào có `glb_url` mà thiếu giấy phép cho phép thương mại, tác giả, nguồn; CSDL chặn (Task 1). Giấy phép cho phép: `CC0-1.0`, `CC-BY-4.0`, `Sketchfab-Standard`, `Owned`.
- Đường dẫn Storage do máy chủ sinh: `cars/{carId}/{kind}/{uuid}.{ext}`; không dùng tên tệp người dùng gửi.
- URL tệp công khai luôn dựng qua một hàm (`publicAssetUrl`) để đổi sang CDN ở GĐ6 chỉ sửa một chỗ.
- Thêm gói bằng `npm i -E` (ghim bản chính xác), commit `package-lock.json`. Gói nén GLB (`@gltf-transform/functions`, `meshoptimizer`, `sharp`) chỉ ở `devDependencies` và không được import từ `src/`.
- Truy cập AA (NFR-10): form lọc và admin dùng phần tử form gốc có `<label>`, điều khiển được bằng bàn phím; lightbox/panorama tôn trọng `prefers-reduced-motion`.

## Review Focus

1. **Đường dẫn upload bị điều khiển**: staff gửi `carId` không tồn tại, `kind` lạ, hoặc tên tệp có `../`; máy chủ phải từ chối hoặc bỏ qua tên tệp, không bao giờ ghi ra ngoài `cars/{carId}/{kind}/`. Test: `buildObjectPath`/`validateUploadRequest` ở Task 14, policy bucket ở Task 1.
2. **Tệp đổi đuôi hoặc hỏng**: `.exe` đổi tên `.glb`, ảnh PNG đổi tên `.jpg`, GLB chưa nén, `attachUpload` gọi với đường dẫn chưa có tệp; phải bị từ chối, tệp hỏng bị xoá, CSDL không đổi. Test: `sniffMedia`, `inspectGlb` (Task 10), `attachUpload` (Task 14).
3. **Nguồn tỷ giá trả dữ liệu xấu**: `result: "error"`, thiếu `VND`, giá trị 0/âm/NaN, HTTP 429; cron không ghi dòng nào và trả mã lỗi; giao diện dùng bản gần nhất, quá 72 giờ thì chỉ hiện VND. Test: adapter (Task 2), route (Task 3), `isStale` (Task 2).
4. **Tham số URL bậy ở `/cars`**: `page=-1`, `page=abc`, `min>max`, `sort=drop`, `brand` không tồn tại, `q` chứa `,()*%`; trang vẫn 200, tham số sai bị bỏ qua, không lỗi PostgREST. Test: `parseCarFilters` và `ilikeAnyFilter` (Task 5), E2E (Task 15).
5. **Xe bị ẩn lộ ra ngoài**: vào thẳng `/cars/<slug xe ẩn>`, xe ẩn còn trong danh sách yêu thích, view `car_cards` với anon; phải 404/không xuất hiện. Test: pgTAP view (Task 1), `getCarDetail` (Task 5), E2E (Task 15).

---

## Cấu trúc tệp

```
supabase/migrations/<ts>_catalog_assets.sql      # bucket, policy, ràng buộc giấy phép, cột ghi nguồn ảnh, view car_cards
supabase/tests/70_catalog_assets.test.sql
supabase/seeds/01_settings.sql                   # + display_currencies
supabase/seeds/02_catalog.sql                    # Task 16: ảnh, giấy phép mô hình khi đã có
src/lib/money.ts                                 # đổi và định dạng tiền
src/lib/rates/source.ts  open-er-api.ts  latest.ts
src/lib/currency.ts                              # cookie tiền tệ
src/lib/catalog/filters.ts  queries.ts  status.ts
src/lib/assets.ts                                # publicAssetUrl
src/lib/media/sniff.ts  image-size.ts
src/lib/glb/inspect.ts
src/lib/admin/upload-rules.ts
src/lib/validation/catalog.ts
src/app/api/cron/exchange-rates/route.ts
src/app/[locale]/cars/page.tsx  cars/[slug]/page.tsx        # 404 dùng trang sẵn có của GĐ1
src/app/[locale]/account/favorites/page.tsx  favorites/actions.ts
src/app/[locale]/admin/brands/…  admin/models/…  admin/cars/…  (page.tsx + actions.ts mỗi thư mục)
src/app/[locale]/currency-actions.ts             # setCurrency
src/components/catalog/car-card.tsx  car-filters.tsx  price.tsx  status-badge.tsx  favorite-button.tsx
src/components/catalog/gallery.tsx  panorama-viewer.tsx  model-credit.tsx  rate-credit.tsx
src/components/currency-switcher.tsx  site-footer.tsx
src/components/admin/upload-field.tsx  (client: resize ảnh + uploadToSignedUrl)
public/placeholder-car.svg
scripts/glb/optimize.mjs  scripts/glb/make-fixture.mjs
tests/fixtures/glb/*.glb  tests/fixtures/media/*                # tệp mẫu nhỏ, sinh bằng script
tests/unit/money.test.ts  rates-*.test.ts  catalog-filters.test.ts  catalog-status.test.ts
tests/unit/media-sniff.test.ts  glb-inspect.test.ts  upload-rules.test.ts  catalog-validation.test.ts
e2e/catalog.spec.ts  e2e/admin-cars.spec.ts  e2e/a11y.spec.ts
.github/workflows/exchange-rates.yml
docs/runbooks/glb-pipeline.md  docs/runbooks/content-licensing.md
```

---

## Task 1: Migration tài sản danh mục và pgTAP (5 giờ)

**Files:**
- Create: `supabase/migrations/<ts>_catalog_assets.sql` (bằng `timeout 60 npx supabase migration new catalog_assets`), `supabase/tests/70_catalog_assets.test.sql`
- Modify: `supabase/seeds/01_settings.sql`, `src/types/database.ts` (`npm run db:types`)

**Interfaces:**
- Consumes: bảng danh mục, `private.is_staff()`, helpers `tests.login_as`, `tests.affected`, `_catalog_fixture.psql` (GĐ1).
- Produces:
  - Bucket `car-models` (public, `file_size_limit` 10485760, MIME `model/gltf-binary`, `application/octet-stream`) và `car-media` (public, 31457280, `image/jpeg`, `image/webp`, `video/mp4`).
  - Policy trên `storage.objects` cho hai bucket: `select`, `insert`, `update`, `delete` cho `authenticated` khi `(select private.is_staff())` và `(storage.foldername(name))[1] = 'cars'`. Không policy nào cho anon (đọc qua URL công khai của bucket).
  - `cars`: `check (model_license in ('CC0-1.0','CC-BY-4.0','Sketchfab-Standard','Owned'))` (cho phép null) và `check (glb_url is null or (model_license is not null and model_author is not null and model_source_url is not null))`.
  - `car_media`: thêm `credit text`, `license text`, `source_url text`.
  - View `public.car_cards with (security_invoker = true)`: `id, slug, year, price, status, condition, fuel_type, mileage_km, thumbnail_url, is_published, created_at, brand_slug, brand_name, model_name, body_type, search_name` (`brand_name || ' ' || model_name || ' ' || year`), `horsepower`, `accel_0_100`; `grant select … to anon, authenticated`.
  - Seed `app_settings`: `('display_currencies', '["USD","EUR"]', 'Ngoại tệ hiển thị tham khảo (FR-72)')`.

- [ ] **Step 1: Viết test thất bại** `70_catalog_assets.test.sql` (`select plan(N)`, `\ir _helpers.psql`, `\ir _catalog_fixture.psql`, `set local storage.allow_delete_query = 'true'`):
  - `results_eq` cấu hình hai bucket đúng giá trị ở Interfaces.
  - staff: `lives_ok` insert `storage.objects` vào `car-models` tên `cars/<id>/model/a.glb`; `throws_ok(..., '42501')` với tên `other/a.glb`.
  - khách A: `throws_ok(..., '42501')` insert vào `car-media`; `is(tests.affected('delete from storage.objects where bucket_id = ''car-models'''), 0::bigint)`.
  - anon: `results_eq('select slug from car_cards order by slug', <chỉ xe publish của fixture>)`; staff thấy cả xe ẩn.
  - `throws_ok($$update cars set model_license = 'CC-BY-NC-4.0' where …$$, '23514')`.
  - `throws_ok($$update cars set glb_url = 'x' , model_license = null where …$$, '23514')`; với đủ ba cột: `lives_ok`.
  - `has_column('car_media', 'credit')`, `has_column('car_media','license')`, `has_column('car_media','source_url')`.
- [ ] **Step 2: Chạy** `npm run db:reset && npm run db:test`. Expected: FAIL ở tệp 70.
- [ ] **Step 3:** Viết migration theo Interfaces (bucket dùng `insert … on conflict do update` như `avatars_bucket.sql`); thêm `display_currencies` vào `01_settings.sql`.
- [ ] **Step 4: Chạy** `npm run db:reset && npm run db:test`. Expected: PASS mọi tệp, kể cả `00_rls_coverage` (view không phải bảng nên không cần RLS riêng; `security_invoker` để RLS của `cars` áp dụng).
- [ ] **Step 5:** `npm run db:types && npm run db:types:check && npm run typecheck`. Expected: PASS, `car_cards` có trong `Views`.
- [ ] **Step 6: Commit** `feat(db): car asset buckets, model licence guard, media credits and car_cards view`.

## Task 2: Tiền tệ và adapter tỷ giá (4 giờ)

**Files:**
- Create: `src/lib/money.ts`, `src/lib/rates/source.ts`, `src/lib/rates/open-er-api.ts`, `src/lib/rates/latest.ts`
- Test: `tests/unit/money.test.ts`, `tests/unit/rates-open-er-api.test.ts`, `tests/unit/rates-latest.test.ts`

**Interfaces:**
- Produces:
  - `type Currency = "VND" | "USD" | "EUR"`; `const DISPLAY_CURRENCIES: readonly Currency[] = ["VND","USD","EUR"]`.
  - `convertFromVnd(vnd: number, ratePerVnd: number): number` (không làm tròn; làm tròn khi định dạng).
  - `formatMoney(amount: number, currency: Currency, locale: Locale): string` — `Intl.NumberFormat` với `vi-VN`/`en-US`; VND `maximumFractionDigits: 0`; USD/EUR làm tròn tới đơn vị (`maximumFractionDigits: 0`, giá xe lớn).
  - `type RateQuote = { currency: Exclude<Currency,"VND">; ratePerVnd: number }`; `interface ExchangeRateSource { readonly name: string; fetchRates(currencies: readonly Exclude<Currency,"VND">[]): Promise<RateQuote[]> }`; `class RateSourceError extends Error`.
  - `openErApiSource(fetchImpl: typeof fetch = fetch): ExchangeRateSource` — `name = "open.er-api.com"`, GET `https://open.er-api.com/v6/latest/USD`.
  - `type DisplayRates = { rates: Partial<Record<Exclude<Currency,"VND">, number>>; fetchedAt: string | null; stale: boolean }`; `isStale(fetchedAt: string | null, now: Date, maxHours = 72): boolean`; `getDisplayRates(db: SupabaseClient<Database>, now?: Date): Promise<DisplayRates>` (lấy dòng mới nhất mỗi đồng trong `display_currencies`; `stale` thì `rates = {}`).

- [ ] **Step 1: Viết test thất bại**:
  - `money.test.ts`: `formatMoney(21500000000, "VND", "vi")` chứa `21.500.000.000` và `₫`; `formatMoney(convertFromVnd(26000000, 1/26000), "USD", "en")` là `"$1,000"`; `formatMoney(1234.6, "EUR", "en")` là `"€1,235"`.
  - `rates-open-er-api.test.ts` (fetch giả trả JSON): `{result:"success", rates:{USD:1, VND:26000, EUR:0.92}}` → `[{currency:"USD", ratePerVnd: 1/26000}, {currency:"EUR", ratePerVnd: 0.92/26000}]`; `result:"error"` → reject `RateSourceError`; thiếu `VND` → reject; `EUR: 0`, `EUR: -1`, `EUR: "x"` → reject; HTTP 429 → reject.
  - `rates-latest.test.ts`: `isStale("2026-12-17T00:00:00Z", new Date("2026-12-20T00:00:01Z"))` là `true`; `isStale(null, …)` là `true`; 71 giờ là `false`.
- [ ] **Step 2: Chạy** `npm test -- money rates`. Expected: FAIL, module chưa có.
- [ ] **Step 3:** Viết bốn tệp theo Interfaces. Adapter kiểm phản hồi bằng Zod; mọi lỗi đổi thành `RateSourceError` có thông báo không chứa dữ liệu nhạy cảm.
- [ ] **Step 4: Chạy lại.** Expected: PASS.
- [ ] **Step 5: Commit** `feat: money formatting and exchange-rate source adapter`.

## Task 3: Cron tỷ giá (3 giờ)

**Files:**
- Create: `src/app/api/cron/exchange-rates/route.ts`, `.github/workflows/exchange-rates.yml`
- Modify: `docs/runbooks/backup-restore.md` (mục workflow định kỳ: thêm exchange-rates, cách bật lại sau 60 ngày)
- Test: `tests/unit/exchange-rates-route.test.ts`

**Interfaces:**
- Consumes: `verifyCronSecret`, `serverEnv`, `createAdminSupabase` (GĐ1); `openErApiSource`, `RateSourceError` (Task 2).
- Produces: `POST /api/cron/exchange-rates` → 401 khi sai secret; 200 `{ ok: true, inserted: number, source }` khi ghi được; 502 `{ ok: false }` khi nguồn lỗi; 503 khi ghi DB lỗi. Đọc `display_currencies` từ `app_settings`, ghi mỗi đồng một dòng `exchange_rates(currency, rate_per_vnd, fetched_at = now(), source)`.

- [ ] **Step 1: Viết test thất bại** theo mẫu `tests/unit/keepalive-route.test.ts` (mock `@/lib/supabase/admin`, `@/lib/env.server`, `@/lib/rates/open-er-api`): sai header → 401 và adapter không được gọi; adapter reject → 502 và `insert` không được gọi; thành công → 200, `insert` nhận 2 dòng USD/EUR với `source: "open.er-api.com"`.
- [ ] **Step 2: Chạy.** Expected: FAIL.
- [ ] **Step 3:** Viết route. Workflow `exchange-rates.yml`: `schedule: cron "40 0 * * *"` (sau giờ nguồn cập nhật ~00:10 UTC) + `workflow_dispatch`; gọi `scripts/ci/expect-200.sh "${DEMO_SITE_URL%/}/api/cron/exchange-rates" '"ok":true' -- -X POST -H "x-cron-secret: $CRON_SECRET"`, giống keepalive.
- [ ] **Step 4: Chạy** `npm test -- exchange-rates-route`. Expected: PASS.
- [ ] **Step 5:** Local: `npm run dev`, `curl -X POST -H "x-cron-secret: <giá trị .env.local>" http://localhost:3000/api/cron/exchange-rates`. Expected: `"ok":true,"inserted":2`; `select currency, rate_per_vnd from exchange_rates` có 2 dòng, USD ≈ 3.8e-5.
- [ ] **Step 6: Commit** `feat: daily exchange-rate cron route and workflow`.

## Task 4: Bộ chọn tiền tệ, hiển thị giá, chân trang (4 giờ)

**Files:**
- Create: `src/lib/currency.ts`, `src/app/[locale]/currency-actions.ts`, `src/components/currency-switcher.tsx`, `src/components/catalog/price.tsx`, `src/components/catalog/rate-credit.tsx`, `src/components/site-footer.tsx`
- Modify: `src/components/site-header.tsx`, `src/app/[locale]/layout.tsx`, `messages/vi.json`, `messages/en.json` (namespace `Currency`, `Footer`)
- Test: `tests/unit/currency.test.ts`

**Interfaces:**
- Consumes: `formatMoney`, `convertFromVnd`, `getDisplayRates`, `Currency` (Task 2).
- Produces:
  - `CURRENCY_COOKIE = "currency"`; `parseCurrency(value: string | undefined): Currency` (mặc định `"VND"`, giá trị lạ → `"VND"`); `getCurrency(): Promise<Currency>` (đọc `cookies()`).
  - Server Action `setCurrency(formData)`: ghi cookie (`path=/`, `sameSite=lax`, 1 năm), `refresh()`.
  - `<Price vnd={number} />` (Server Component): luôn hiện giá VND; nếu tiền tệ đang chọn ≠ VND và có tỷ giá không cũ thì thêm dòng nhỏ "≈ $820,000 (tham khảo)". `<RateCredit />`: "Tỷ giá cập nhật {thời điểm} · Rates By Exchange Rate API" có link `https://www.exchangerate-api.com`, chỉ hiện khi đang chọn ngoại tệ.
  - `<SiteFooter />`: dòng "Dữ liệu minh hoạ, không liên kết với các hãng xe." / "Illustrative data, not affiliated with any car maker." cùng link điều khoản/quyền riêng tư sẵn có.

- [ ] **Step 1: Viết test thất bại** `currency.test.ts`: `parseCurrency(undefined) === "VND"`, `parseCurrency("USD") === "USD"`, `parseCurrency("usd") === "VND"`, `parseCurrency("BTC") === "VND"`.
- [ ] **Step 2: Chạy.** Expected: FAIL.
- [ ] **Step 3:** Viết các tệp. Bộ chọn là `<form action={setCurrency}>` với `<select name="currency">` + nút gửi ẩn khi có JS (giống `LocaleSwitcher`), đặt cạnh bộ chọn ngôn ngữ. Phần đọc cookie bọc trong `<Suspense>` để không làm cả layout thành động (theo docs `cacheComponents`).
- [ ] **Step 4: Chạy** `npm test && npm run typecheck && npm run lint && npm run build`. Expected: PASS; lint không báo chuỗi cứng.
- [ ] **Step 5: Commit** `feat: currency switcher, reference price display and affiliation footer`.

## Task 5: Lớp truy vấn danh mục và tham số lọc (4 giờ)

**Files:**
- Create: `src/lib/catalog/filters.ts`, `src/lib/catalog/queries.ts`, `src/lib/catalog/status.ts`, `src/lib/assets.ts`
- Test: `tests/unit/catalog-filters.test.ts`, `tests/unit/catalog-status.test.ts`

**Interfaces:**
- Consumes: view `car_cards`, bảng `cars`, `car_specs`, `car_media`, `brands`, `car_models` (Task 1); `ilikeAnyFilter` (`src/lib/admin/ilike-filter.ts`, GĐ1); `pickLocale`.
- Produces:
  - `PAGE_SIZE = 12`; `type CarSort = "newest" | "price_asc" | "price_desc" | "year_desc" | "year_asc"`.
  - `type CarFilters = { q?: string; brands: string[]; min?: number; max?: number; yearFrom?: number; yearTo?: number; body?: BodyType; fuel?: FuelType; condition?: CarCondition; sort: CarSort; page: number }`.
  - `parseCarFilters(sp: Record<string, string | string[] | undefined>): CarFilters` — Zod `safeParse` từng tham số, tham số sai bị bỏ (không ném); `q` cắt còn 80 ký tự; `min > max` thì bỏ cả hai; `page` mặc định 1, tối đa 1000.
  - `toSearchParams(f: CarFilters, patch?: Partial<CarFilters>): string` (dùng cho link phân trang/sắp xếp, bỏ giá trị mặc định).
  - `type CarCard = Database["public"]["Views"]["car_cards"]["Row"]`; `listCars(db, f): Promise<{ items: CarCard[]; total: number }>` (`count: "exact"`, `range`).
  - `type CarDetail = { car; brand; model; specs; media: CarMedia[]; }` (dùng kiểu sinh từ `database.ts`); `getCarDetail(db, slug): Promise<CarDetail | null>` (null khi không thấy; RLS đã ẩn xe chưa publish với khách).
  - `listFilterBrands(db): Promise<{ slug: string; name: string }[]>`.
  - `canDeposit(car: { status: CarStatus; is_published: boolean }): boolean` (= `is_published && status === "available"`); `statusBadge(status: CarStatus): "holding" | "reserved" | "sold" | null`.
  - `publicAssetUrl(bucket: "car-models" | "car-media", path: string): string` (= `${NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${bucket}/${path}`); URL tuyệt đối có sẵn thì trả nguyên.

- [ ] **Step 1: Viết test thất bại**:
  - `catalog-filters.test.ts`: `parseCarFilters({})` → `{ brands: [], sort: "newest", page: 1 }`; `{page:"-1"}` và `{page:"abc"}` → `page: 1`; `{brand:["ferrari","porsche"]}` → `brands` có 2; `{brand:"Ferrari!"}` → `brands: []` (chỉ nhận `^[a-z0-9-]+$`); `{min:"5", max:"1"}` → không có `min`/`max`; `{sort:"drop"}` → `"newest"`; `{body:"tank"}` → không có `body`; `{q:"a".repeat(200)}` → độ dài 80; `toSearchParams(parseCarFilters({sort:"price_asc"}), {page:2})` là `"sort=price_asc&page=2"`.
  - `catalog-status.test.ts`: `canDeposit` chỉ đúng với `{available, true}`; `{available,false}`, `{holding,true}`, `{reserved,true}`, `{sold,true}` đều sai; `statusBadge("available") === null`.
- [ ] **Step 2: Chạy.** Expected: FAIL.
- [ ] **Step 3:** Viết `filters.ts`, `status.ts`, `assets.ts`, rồi `queries.ts`: `q` lọc bằng `.or(ilikeAnyFilter(["search_name"], q))`; `brands` bằng `.in("brand_slug", …)`; giá/năm bằng `gte`/`lte`; sắp xếp `newest` = `created_at desc`, phụ `slug` để ổn định thứ tự.
- [ ] **Step 4: Chạy** `npm test && npm run typecheck`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: catalog filters, queries and deposit eligibility`.

## Task 6: Trang `/cars` (5 giờ)

**Files:**
- Create: `src/app/[locale]/cars/page.tsx`, `src/components/catalog/car-card.tsx`, `src/components/catalog/car-filters.tsx`, `src/components/catalog/status-badge.tsx`, `public/placeholder-car.svg`
- Modify: `messages/*.json` (namespace `Cars`), `src/components/site-header.tsx` (link "Xe"), `src/app/[locale]/page.tsx` (nút sang `/cars` cho tới khi GĐ3 thay bằng sảnh)

**Interfaces:**
- Consumes: `parseCarFilters`, `toSearchParams`, `listCars`, `listFilterBrands`, `statusBadge`, `publicAssetUrl` (Task 5); `<Price>` (Task 4); `<FavoriteButton>` (Task 9 thêm vào thẻ; task này chừa chỗ).
- Produces: `<CarCard car={CarCard} favorited?={boolean} />` dùng lại ở `/account/favorites`; `<StatusBadge status />`.

- [ ] **Step 1:** Đọc `node_modules/next/dist/docs/` phần `page.tsx` `searchParams` (Promise) và cách dùng với `cacheComponents`; ghi chú ngắn vào đầu `page.tsx` nếu có điểm khác thói quen cũ.
- [ ] **Step 2:** Viết trang: `generateMetadata` song ngữ; form GET `<CarFilters>` (ô tìm, checkbox hãng, ô giá min/max ghi "VND", năm từ/đến, select thân xe/nhiên liệu/tình trạng, select sắp xếp, nút "Lọc" và link "Xoá lọc"); lưới thẻ; dòng "N xe"; phân trang bằng link; trạng thái rỗng có link xoá lọc. Thẻ xe: ảnh `next/image` `unoptimized` 640×400 (placeholder khi không có), tên hãng + mẫu + năm, `<Price>`, `<StatusBadge>`.
- [ ] **Step 3: Kiểm tay** `npm run db:reset && npm run dev`: `/cars` hiện 5 xe; `/cars?brand=porsche` 1 xe; `/cars?sort=price_desc` McLaren đầu; `/cars?page=abc&sort=drop` vẫn 200; `/en/cars` tiếng Anh.
- [ ] **Step 4: Chạy** `npm run typecheck && npm run lint && npm run build`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: /cars grid with search, filters, sort and pagination`.

## Task 7: Trang `/cars/[slug]` (6 giờ)

**Files:**
- Create: `src/app/[locale]/cars/[slug]/page.tsx`, `src/components/catalog/gallery.tsx` (client), `src/components/catalog/model-credit.tsx`
- Modify: `messages/*.json` (namespace `Car`)

**Interfaces:**
- Consumes: `getCarDetail`, `canDeposit`, `statusBadge`, `publicAssetUrl` (Task 5); `<Price>`, `<RateCredit>` (Task 4); `<PanoramaViewer>` (Task 8, task này hiện link/ảnh tĩnh tới khi Task 8 xong).
- Produces: `<ModelCredit car />` — khi có `glb_url`: "Mô hình 3D: {model_author} · {model_license} · nguồn" (link `model_source_url`, `rel="noopener noreferrer"`); với `CC-BY-4.0` bắt buộc hiện, các giấy phép khác vẫn hiện tác giả. `<Gallery items />` — lưới ảnh, lightbox `<dialog>` đóng bằng Esc, mũi tên trái/phải chuyển ảnh, focus trở lại ảnh đã mở; ảnh có `credit` hiện chú thích "Ảnh: {credit} · {license}".

- [ ] **Step 1:** Viết trang: `getCarDetail` trả null → `notFound()` (theo cách trang 404 "mềm" của GĐ1, quyết định 38); `generateMetadata` (tiêu đề "Hãng Mẫu Năm"); khối chính: ảnh `sort_order = 0` làm ảnh lớn (`priority`, `fetchPriority="high"`, kích thước cố định) hoặc placeholder; giá `<Price>`; `<StatusBadge>` + dải trạng thái khi `statusBadge` khác null; vùng hành động: `canDeposit` đúng → nút "Đặt cọc" `disabled` kèm chú thích "Mở ở bản tiếp theo" (GĐ4 nối), sai → nút ẩn và hiện lý do; nút yêu thích (Task 9); mô tả `pickLocale`; bảng thông số (bỏ dòng null); số km, nhiên liệu, tình trạng; `<Gallery>` ảnh; video `<video controls preload="none">`; panorama; `<ModelCredit>`.
- [ ] **Step 2: Kiểm tay**: `/cars/porsche-911-gt3-2024` hiện đủ; đặt `is_published = false` cho xe đó bằng Studio → khách thấy trang 404, staff đăng nhập vẫn xem được; đổi `status = 'reserved'` → có dải "Đã giữ chỗ", không có nút đặt cọc.
- [ ] **Step 3: Chạy** `npm run typecheck && npm run lint && npm run build`. Expected: PASS.
- [ ] **Step 4: Commit** `feat: car detail page with specs, gallery, status band and model credit`.

## Task 8: Trình xem panorama (3 giờ)

**Files:**
- Create: `src/components/catalog/panorama-viewer.tsx` (client)
- Modify: `package.json` (`npm i -E three`, `npm i -D -E @types/three`), `src/app/[locale]/cars/[slug]/page.tsx`

**Interfaces:**
- Produces: `<PanoramaViewer src={string} alt={string} />` — mặc định hiện ảnh tĩnh + nút "Xem 360°"; bấm mới `import("three")` động và dựng hình cầu equirectangular kéo chuột/vuốt để xoay, phím mũi tên xoay, Esc thoát; `prefers-reduced-motion` thì không quay tự động; WebGL không có thì giữ ảnh tĩnh. Giải phóng renderer/texture khi đóng.

- [ ] **Step 1:** Viết component (render theo yêu cầu: chỉ vẽ khi tương tác; `setPixelRatio(Math.min(devicePixelRatio, 2))`).
- [ ] **Step 2: Kiểm tay** với một ảnh 2:1 bất kỳ nạp tạm vào `car_media` local: mở, kéo, phím mũi tên, Esc; DevTools Network xác nhận chunk `three` chỉ tải sau khi bấm.
- [ ] **Step 3: Chạy** `npm run build && npm run check:bundle`. Expected: PASS; JS ban đầu của `/cars/[slug]` không chứa three (kiểm bằng báo cáo build).
- [ ] **Step 4: Commit** `feat: lazy 360° panorama viewer`.

## Task 9: Yêu thích (3 giờ)

**Files:**
- Create: `src/app/[locale]/account/favorites/page.tsx`, `src/app/[locale]/account/favorites/actions.ts`, `src/components/catalog/favorite-button.tsx`
- Modify: `src/components/catalog/car-card.tsx`, `src/app/[locale]/cars/[slug]/page.tsx`, `src/app/[locale]/account/layout.tsx` (menu), `messages/*.json` (namespace `Favorites`)

**Interfaces:**
- Consumes: `getCurrentUser`, `createServerSupabase` (GĐ1); `<CarCard>` (Task 6).
- Produces: Server Action `toggleFavorite(_prev, formData): Promise<ActionResult<"unauthenticated" | "not_found">>` — `carId` từ form; chưa đăng nhập → `redirect('/login?next=' + đường dẫn hiện tại)` qua `safeNextPath`; có rồi thì xoá, chưa có thì thêm (client theo phiên, RLS `favorites` của GĐ1). `getFavoriteIds(): Promise<Set<string>>` (rỗng khi chưa đăng nhập). `<FavoriteButton carId favorited />` là form, `aria-pressed`.

- [ ] **Step 1:** Viết action, nút, trang `/account/favorites` (lấy `favorites` join `car_cards`; RLS tự bỏ xe đã ẩn; rỗng thì link sang `/cars`).
- [ ] **Step 2: Kiểm tay**: chưa đăng nhập bấm tim → về `/login?next=/cars`; khách A thêm 2 xe → `/account/favorites` có 2; bỏ một → còn 1; ẩn xe còn lại (Studio) → danh sách rỗng.
- [ ] **Step 3: Chạy** `npm run typecheck && npm run lint && npm run build`. Expected: PASS.
- [ ] **Step 4: Commit** `feat: favourites toggle and /account/favorites`.

## Task 10: Nhận dạng tệp và `inspectGlb` (5 giờ)

**Files:**
- Create: `src/lib/media/sniff.ts`, `src/lib/media/image-size.ts`, `src/lib/glb/inspect.ts`, `scripts/glb/make-fixture.mjs`, `tests/fixtures/glb/*.glb`, `tests/fixtures/media/*`
- Modify: `package.json` (`npm i -D -E @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer sharp`; script `glb:fixtures`)
- Test: `tests/unit/media-sniff.test.ts`, `tests/unit/glb-inspect.test.ts`

**Interfaces:**
- Produces:
  - `type MediaKind = "jpeg" | "png" | "webp" | "mp4" | "glb"`; `sniffMedia(bytes: Uint8Array): MediaKind | null` (magic bytes: `FF D8 FF`, `89 50 4E 47`, `RIFF....WEBP`, `....ftyp` ở offset 4, `glTF` + version 2).
  - `readImageSize(bytes: Uint8Array): { width: number; height: number; format: "jpeg" | "png" | "webp" } | null` (PNG IHDR; JPEG quét marker SOF0–SOF15 trừ C4/C8/CC; WebP VP8/VP8L/VP8X).
  - `type GlbIssueCode = "not_glb" | "too_large" | "no_compression" | "has_camera" | "has_light" | "texture_too_large" | "missing_material"`; `type GlbIssue = { code: GlbIssueCode; detail?: string }`; `type GlbReport = { ok: boolean; errors: GlbIssue[]; warnings: GlbIssue[]; stats: { bytes: number; meshes: number; materials: string[]; maxTextureSize: number; compression: "meshopt" | "draco" | null } }`.
  - `MAX_GLB_BYTES = 10 * 1024 * 1024`, `MAX_TEXTURE_SIZE = 2048`, `REQUIRED_MATERIALS = ["body_paint"]`, `RECOMMENDED_MATERIALS = ["wheel_rim", "interior_main"]`.
  - `inspectGlb(bytes: Uint8Array): GlbReport` — TS thuần, không wasm, không import `@gltf-transform/*` (để chạy trong Route/Action nhẹ): đọc header 12 byte, chunk JSON và BIN; ảnh lấy từ `images[].bufferView` rồi `readImageSize`; `missing_material` của danh sách khuyến nghị là cảnh báo, của danh sách bắt buộc là lỗi.
  - `npm run glb:fixtures` sinh bằng `@gltf-transform/core`: `ok.glb` (hộp nhỏ, meshopt, material `body_paint`/`wheel_rim`/`interior_main`, texture PNG 64×64), `no-compression.glb`, `big-texture.glb` (texture 4096×16 PNG), `camera.glb`, `missing-paint.glb`; và `tests/fixtures/media/` gồm `tiny.jpg`, `tiny.png`, `tiny.webp`, `pano-2x1.jpg` (64×32), `not-image.bin`. Tệp sinh ra được commit (vài KB).

- [ ] **Step 1:** Viết `make-fixture.mjs`, chạy `npm run glb:fixtures`, commit tệp mẫu cùng task.
- [ ] **Step 2: Viết test thất bại**:
  - `media-sniff.test.ts`: mỗi tệp mẫu ra đúng `MediaKind`; `not-image.bin` → `null`; `readImageSize(pano-2x1.jpg)` → `{width:64,height:32,format:"jpeg"}`; tệp PNG đổi tên `.jpg` vẫn ra `"png"`.
  - `glb-inspect.test.ts`: `ok.glb` → `ok: true`, `compression: "meshopt"`, `materials` chứa `body_paint`; `no-compression.glb` → lỗi `no_compression`; `big-texture.glb` → lỗi `texture_too_large` với `detail` "4096x16"; `camera.glb` → lỗi `has_camera`; `missing-paint.glb` → lỗi `missing_material` (`body_paint`); `tiny.jpg` → lỗi `not_glb`; mảng 10 MB + 1 byte có header GLB → lỗi `too_large`.
- [ ] **Step 3: Chạy.** Expected: FAIL.
- [ ] **Step 4:** Viết `sniff.ts`, `image-size.ts`, `inspect.ts`.
- [ ] **Step 5: Chạy** `npm test`. Expected: PASS.
- [ ] **Step 6: Commit** `feat: media sniffing and GLB convention inspector`.

## Task 11: Script chuẩn hoá GLB và runbook (4 giờ)

**Files:**
- Create: `scripts/glb/optimize.mjs`, `docs/runbooks/glb-pipeline.md`, `docs/runbooks/content-licensing.md`
- Modify: `package.json` (script `glb:optimize`), `README.md` (bảng lệnh)

**Interfaces:**
- Consumes: `inspectGlb` (Task 10). Script import thẳng `src/lib/glb/inspect.ts` nhờ type stripping có sẵn của Node 24 (vì vậy `inspect.ts`, `sniff.ts`, `image-size.ts` chỉ import nhau bằng đường dẫn tương đối có đuôi `.ts`, không dùng alias `@/`, không dùng cú pháp TS cần biên dịch như `enum`).
- Produces: `npm run glb:optimize -- <in.glb|in.gltf> <out.glb> [--map body_paint=<tên cũ>] [--map wheel_rim=<…>] [--map interior_main=<…>] [--list]`: `--list` in danh sách material/kích thước texture rồi thoát; ngược lại chạy `dedup`, `prune`, xoá camera và `KHR_lights_punctual`, đổi tên material theo `--map`, `textureCompress({ targetFormat: "webp", resize: [2048, 2048] })` bằng `sharp`, `meshopt` (encoder `meshoptimizer`), ghi tệp, chạy `inspectGlb` và in báo cáo; thoát 1 nếu `ok` sai.

- [ ] **Step 1:** Viết script.
- [ ] **Step 2: Kiểm** `npm run glb:optimize -- tests/fixtures/glb/no-compression.glb %TEMP%/o.glb`. Expected: in báo cáo, `compression: meshopt`, thoát 0. Với `--map body_paint=KhongCo` → báo "material KhongCo không có", thoát 1.
- [ ] **Step 3:** `glb-pipeline.md`: quy ước SRS 8.3, các bước (tải từ Sketchfab định dạng glTF/GLB → `--list` để tìm tên material → chạy với `--map` → upload trong admin), kiểm trục +Y lên, đầu xe +Z, gốc giữa gầm (mở bằng https://gltf-viewer.donmccurdy.com), lỗi thường gặp. `content-licensing.md`: giấy phép được nhận (bảng 4 giá trị), cách ghi tác giả/nguồn cho mô hình và ảnh, CC-BY-SA chỉ dùng cho ảnh (không chỉnh sửa ảnh), giấy phép của tác giả mô hình không thay quyền nhãn hiệu của hãng (SRS 9.3), lưu ảnh chụp trang giấy phép vào thư mục riêng ngoài repo.
- [ ] **Step 4: Commit** `feat: GLB optimise script and content pipeline runbooks`.

## Task 12: Admin hãng, mẫu xe, tuỳ chọn cấu hình (5 giờ)

**Files:**
- Create: `src/lib/validation/catalog.ts`, `src/app/[locale]/admin/brands/page.tsx`, `admin/brands/actions.ts`, `admin/models/page.tsx`, `admin/models/[id]/page.tsx`, `admin/models/actions.ts`
- Modify: `src/app/[locale]/admin/layout.tsx` (menu Hãng, Mẫu xe, Xe cho staff), `messages/*.json` (namespace `AdminCatalog`)
- Test: `tests/unit/catalog-validation.test.ts`

**Interfaces:**
- Consumes: `getCurrentUser`, `hasRole`, `createServerSupabase`, `createAdminSupabase`, `writeAudit`, `ActionResult` (GĐ1).
- Produces:
  - `i18nTextSchema` (`{vi, en}` bắt buộc, cắt khoảng trắng, `vi` không rỗng, tối đa 5000 ký tự mỗi bản); `slugSchema` (`^[a-z0-9]+(-[a-z0-9]+)*$`, ≤ 80); `brandSchema`, `modelSchema` (`brandId`, `name`, `slug`, `bodyType`, `description`), `optionSchema` (`type`, `name: i18nTextSchema`, `priceDelta` số nguyên ≥ 0, `materialKey` khớp `type`: paint→`body_paint`, wheel→`wheel_rim`, interior→`interior_main`; `valueHex` `^#[0-9A-Fa-f]{6}$` hoặc rỗng, `isDefault`).
  - Hàm dùng chung `requireStaff(): Promise<CurrentUser>` trong `src/lib/auth/require-staff.ts` (không phải staff → ném lỗi `forbidden`, action trả `{ok:false, error:"forbidden"}`).
  - Actions: `saveBrand`, `saveModel`, `saveOption`, `deleteOption` — mỗi action ghi `audit_logs` (`action` dạng `brand.create|brand.update|model.*|option.*`). Mỗi mẫu xe chỉ một tuỳ chọn `is_default` mỗi loại (bỏ cờ của tuỳ chọn khác khi đặt).

- [ ] **Step 1: Viết test thất bại** `catalog-validation.test.ts`: `i18nTextSchema` từ chối `{vi:""}`, nhận `{vi:"a", en:""}`; `slugSchema` từ chối `"Ferrari 296"`, `"-a"`, nhận `"ferrari-296-gtb"`; `optionSchema` từ chối `type:"wheel"` với `materialKey:"body_paint"`, từ chối `priceDelta: -1` và `1.5`, từ chối `valueHex:"red"`.
- [ ] **Step 2: Chạy.** Expected: FAIL.
- [ ] **Step 3:** Viết schema, `requireStaff`, trang và action. Lỗi ràng buộc CSDL `23505` (trùng slug/tên) trả `error: "duplicate"` để form hiện thông báo.
- [ ] **Step 4: Chạy** `npm test && npm run typecheck && npm run lint && npm run build`. Expected: PASS.
- [ ] **Step 5: Kiểm tay** bằng `staff@showroom.test`: thêm hãng, sửa mô tả mẫu xe, thêm tuỳ chọn màu; `select action from audit_logs order by id desc limit 3` có 3 dòng.
- [ ] **Step 6: Commit** `feat(admin): brands, models and configuration options`.

## Task 13: Admin xe: danh sách, tạo, sửa, ẩn/hiện (6 giờ)

**Files:**
- Create: `src/app/[locale]/admin/cars/page.tsx`, `admin/cars/new/page.tsx`, `admin/cars/[id]/page.tsx`, `admin/cars/actions.ts`
- Modify: `src/lib/validation/catalog.ts`, `messages/*.json` (namespace `AdminCars`)
- Test: `tests/unit/catalog-validation.test.ts` (thêm case)

**Interfaces:**
- Consumes: `requireStaff`, schema Task 12, `writeAudit`, `canDeposit`/`statusBadge` để hiện trạng thái.
- Produces:
  - `carSchema` (`modelId`, `slug`, `vin` 17 ký tự `^[A-HJ-NPR-Z0-9]{17}$` hoặc rỗng, `year` 1950–2100, `price` số nguyên 1–10^13, `condition`, `fuelType`, `mileageKm` ≥ 0, `description`), `specsSchema` (số nguyên dương hoặc rỗng; `accel0100` 0,1–99,99), `slotSchema` (`posX/posY/posZ` hữu hạn trong [-1000, 1000], `rotY` [-2π, 2π], `scale` (0, 100]), `licenseSchema` (`modelLicense` ∈ 4 giá trị, `modelAuthor` 1–200, `modelSourceUrl` URL `https:`, `modelDownloadedAt` ngày).
  - Actions: `createCar(formData) → redirect tới /admin/cars/{id}`, `updateCar`, `saveSpecs` (upsert), `saveSlot` (upsert theo `car_id`), `saveModelLicense`, `setCarPublished({carId, published})`. `setCarPublished(true)` trả `error: "needs_cover"` khi thiếu `thumbnail_url` hoặc không có ảnh nào, `"needs_description"` khi `description.vi` rỗng. Không có action xoá xe. Mọi action ghi `audit_logs` (`car.create|car.update|car.specs|car.slot|car.license|car.publish|car.unpublish`).
  - Trang danh sách: mọi xe (kể cả ẩn), cột trạng thái publish, trạng thái bán, có GLB hay chưa, giấy phép; tìm theo tên bằng `car_cards.search_name`.
  - Trang sửa chia mục: Thông tin chung · Thông số · Mô tả · Ảnh và video (Task 14) · Mô hình 3D (Task 14) · Giấy phép mô hình · Vị trí trong sảnh · nút Ẩn/Hiện.

- [ ] **Step 1: Viết test thất bại** (thêm vào `catalog-validation.test.ts`): `carSchema` từ chối `price: 0`, `price: 1.5`, `year: 1949`, `vin` có chữ `I`; `slotSchema` từ chối `scale: 0` và `posX: Infinity`; `licenseSchema` từ chối `"CC-BY-NC-4.0"` và `modelSourceUrl: "http://…"`, `"javascript:alert(1)"`.
- [ ] **Step 2: Chạy.** Expected: FAIL.
- [ ] **Step 3:** Viết schema, action, ba trang. Lỗi CSDL `23514` từ ràng buộc giấy phép (Task 1) trả `error: "license_required"`.
- [ ] **Step 4: Chạy** `npm test && npm run typecheck && npm run lint && npm run build`. Expected: PASS.
- [ ] **Step 5: Kiểm tay** bằng staff: tạo xe mới (chưa publish) → không có trên `/cars`; bấm Hiện khi chưa có ảnh → thông báo cần ảnh bìa; khách A vào `/admin/cars` → 404.
- [ ] **Step 6: Commit** `feat(admin): car list, create, edit, publish guard and slot coordinates`.

## Task 14: Upload ảnh, video, panorama, GLB (7 giờ)

**Files:**
- Create: `src/lib/admin/upload-rules.ts`, `src/app/[locale]/admin/cars/[id]/upload-actions.ts`, `src/components/admin/upload-field.tsx` (client), `src/components/admin/media-list.tsx`
- Modify: `src/app/[locale]/admin/cars/[id]/page.tsx`, `src/lib/action-result.ts`, `messages/*.json`
- Test: `tests/unit/upload-rules.test.ts`, `tests/unit/upload-actions.test.ts`

**Interfaces:**
- Consumes: `sniffMedia`, `readImageSize`, `inspectGlb` (Task 10); `requireStaff`, `writeAudit`; `publicAssetUrl` (Task 5); bucket và policy (Task 1).
- Produces:
  - `type UploadKind = "model" | "cover" | "image" | "panorama" | "video"`; `UPLOAD_RULES: Record<UploadKind, { bucket: "car-models" | "car-media"; exts: string[]; kinds: MediaKind[]; maxBytes: number }>` (model: glb 10 MB; cover/image: jpg/jpeg/webp 5 MB; panorama: jpg/jpeg/webp 10 MB; video: mp4 30 MB).
  - `validateUploadRequest(input: { kind: string; filename: string; size: number }): { ok: true; kind: UploadKind; ext: string } | { ok: false; error: "bad_kind" | "bad_ext" | "too_large" }` (ext lấy từ phần cuối tên tệp, chữ thường; `jpeg` chuẩn hoá thành `jpg`).
  - `buildObjectPath(carId: string, kind: UploadKind, ext: string, id = crypto.randomUUID()): string` → `cars/${carId}/${kind}/${id}.${ext}`; ném lỗi nếu `carId` không phải UUID.
  - `type UploadError = "forbidden" | "not_found" | "bad_kind" | "bad_ext" | "too_large" | "forbidden_path" | "missing" | "bad_type" | "bad_ratio" | "invalid_glb" | "license_required"`. Thêm vào `src/lib/action-result.ts`: `type ActionData<E extends string, D> = { ok: true; data: D } | { ok: false; error: E; issues?: GlbIssue[] }` (không đổi `ActionResult` sẵn có).
  - `createUploadUrl(input: { carId; kind; filename; size }): Promise<ActionData<UploadError, { bucket; path; token }>>` — `requireStaff`, kiểm xe tồn tại, `validateUploadRequest`, `buildObjectPath`, `storage.from(bucket).createSignedUploadUrl(path)` bằng client theo phiên (policy staff của Task 1 kiểm thêm một lớp). Với `cover`, trình duyệt gọi hai lần (bản 1920 và 640).
  - `attachUpload(input: { carId; kind; path; path640?: string; alt?: I18nText; credit?; license?; sourceUrl? }): Promise<ActionData<UploadError, { warnings: GlbIssue[] }>>` — kiểm `path` có tiền tố `cars/${carId}/${kind}/`; tải tệp bằng client admin (`download`); không có tệp → `"missing"`; kiểm `sniffMedia` khớp `UPLOAD_RULES[kind].kinds` và kích thước; `panorama`: `readImageSize` tỉ lệ 2:1 (sai số 1%) và ≤ 8192×4096; `model`: `inspectGlb`, `ok` sai → `"invalid_glb"` kèm `issues = errors`. Hỏng → xoá tệp, trả lỗi, CSDL không đổi. Đạt → `model`: `cars.glb_url` (xoá tệp GLB cũ); `cover`: `cars.thumbnail_url` = bản 640 và `car_media` (image, `sort_order = 0`, các ảnh khác đẩy xuống); `image|panorama|video`: thêm `car_media` cuối danh sách. Ghi `audit_logs` (`media.attach`, `model.attach`).
  - `removeMedia({ mediaId })`, `moveMedia({ mediaId, direction: "up" | "down" })` — xoá dòng và tệp; ghi audit.
  - `<UploadField carId kind accept />`: chọn tệp → (ảnh/cover) `createImageBitmap` + canvas → WebP chất lượng 0.85, cạnh dài ≤ 1920 (cover thêm bản 640); panorama/video/GLB giữ nguyên → `createUploadUrl` → `supabase.storage.from(bucket).uploadToSignedUrl(path, token, blob)` (client trình duyệt) → `attachUpload`; hiện tiến độ, lỗi, cảnh báo GLB. Với GLB: chặn trước khi upload nếu đã có giấy phép chưa nhập (CSDL cũng chặn).

- [ ] **Step 1: Viết test thất bại**:
  - `upload-rules.test.ts`: `validateUploadRequest({kind:"model", filename:"car.GLB", size:1})` → ok, `ext:"glb"`; `{kind:"model", filename:"car.exe", …}` → `bad_ext`; `{kind:"image", filename:"a.png", …}` → `bad_ext`; `{kind:"video", filename:"a.mp4", size: 30*1024*1024+1}` → `too_large`; `{kind:"script", …}` → `bad_kind`; `{kind:"image", filename:"../../x.jpeg", size:1}` → ok, `ext:"jpg"` (tên tệp không đi vào path); `buildObjectPath(uuid, "image", "jpg", "id1")` là `cars/${uuid}/image/id1.jpg`; `buildObjectPath("../x", …)` ném lỗi.
  - `upload-actions.test.ts` (mock client admin/phiên, `requireStaff`, `writeAudit`): `attachUpload` với `path` của xe khác → `forbidden_path`, không gọi `download`; `download` trả lỗi → `missing`; tệp PNG cho `kind:"image"` → `bad_type` và `remove` được gọi; `pano-2x1.jpg` cho `panorama` → ok; `tiny.jpg` (không 2:1) cho `panorama` → `bad_ratio`; `no-compression.glb` cho `model` → `invalid_glb`, `remove` được gọi, `update` không được gọi; `ok.glb` → ok, `update` nhận `glb_url` dựng bằng `publicAssetUrl`.
- [ ] **Step 2: Chạy.** Expected: FAIL.
- [ ] **Step 3:** Viết `upload-rules.ts`, `upload-actions.ts`, `upload-field.tsx`, `media-list.tsx` (danh sách có nút lên/xuống/xoá, ô credit/giấy phép/nguồn cho từng ảnh).
- [ ] **Step 4: Chạy** `npm test && npm run typecheck && npm run lint && npm run build`. Expected: PASS.
- [ ] **Step 5: Kiểm tay** local bằng staff: upload ảnh bìa → thẻ xe trên `/cars` có ảnh; upload `ok.glb` khi chưa có giấy phép → thông báo cần giấy phép; nhập giấy phép rồi upload → `glb_url` có giá trị, `<ModelCredit>` hiện trên trang chi tiết; upload `big-texture.glb` → báo lỗi texture, Studio không còn tệp đó trong bucket.
- [ ] **Step 6: Commit** `feat(admin): direct-to-storage uploads with server-side media and GLB checks`.

## Task 15: E2E, kiểm tra truy cập và CI (4 giờ)

**Files:**
- Create: `e2e/catalog.spec.ts`, `e2e/admin-cars.spec.ts`, `e2e/a11y.spec.ts`
- Modify: `package.json` (`npm i -D -E @axe-core/playwright`), `e2e/access-control.spec.ts`

**Interfaces:**
- Consumes: mọi trang ở Task 4–14; tài khoản thử và seed 5 xe (GĐ1); `tests/fixtures/glb/ok.glb`, `tests/fixtures/media/tiny.jpg`.

- [ ] **Step 1: Viết test E2E**:
  - `catalog.spec.ts` › "khách lọc và xem chi tiết": `/cars` có 5 thẻ; chọn hãng Porsche + Lọc → URL có `brand=porsche`, 1 thẻ; bấm thẻ → `/cars/porsche-911-gt3-2024`, thấy "510" mã lực; `/cars?page=abc&sort=drop&min=9&max=1` trả 200 và có 5 thẻ.
  - `catalog.spec.ts` › "đổi tiền tệ" (một phần kịch bản SRS 1): chèn tỷ giá USD bằng client admin trong `beforeAll`; chọn USD → giá có "≈ $" và "tham khảo", có link "Rates By Exchange Rate API"; tải lại vẫn là USD; đổi ngôn ngữ sang EN vẫn là USD.
  - `catalog.spec.ts` › "yêu thích" (một phần kịch bản SRS 2): chưa đăng nhập bấm tim → về `/login?next=`; đăng nhập khách A → bấm tim xe Ferrari → `/account/favorites` có Ferrari; bỏ tim → rỗng.
  - `admin-cars.spec.ts` › "nhân viên thêm xe kèm GLB, xe hiện trên /cars" (phần 2D của kịch bản SRS 9): đăng nhập staff → `/admin/cars/new` tạo xe slug ngẫu nhiên → upload `tiny.jpg` làm bìa → nhập giấy phép CC-BY-4.0 → upload `ok.glb` → Hiện → mở `/cars?q=<tên mẫu>` thấy xe; trang chi tiết có dòng "Mô hình 3D".
  - `access-control.spec.ts` thêm: khách A vào `/admin/cars` → nội dung 404; slug xe ẩn → 404 với khách, xem được với staff.
  - `a11y.spec.ts`: `AxeBuilder` với tag `wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa` trên `/cars`, `/cars/ferrari-296-gtb-2024`, `/account/favorites` (khách A), `/admin/cars` (staff) → `violations` rỗng.
- [ ] **Step 2: Chạy** `npm run build && npm run e2e`. Expected: PASS (lỗi phát sinh thì sửa ở task gốc).
- [ ] **Step 3:** Xác nhận job `e2e` trong `ci.yml` chạy được tệp mới (Supabase local có Storage; nếu `supabase start` trong CI đang loại `storage` thì bỏ khỏi danh sách loại trừ). Mở PR, chờ `quality`, `database`, `e2e` xanh.
- [ ] **Step 4: Commit** `test(e2e): catalog, favourites, admin upload and axe accessibility checks`.

## Task 16: Nội dung có giấy phép, triển khai và nghiệm thu G2 (4 giờ, một phần do chủ dự án làm)

**Files:**
- Modify: `supabase/seeds/02_catalog.sql` (nếu đổi mẫu xe), `docs/runbooks/environments.md`, `README.md` (bảng "Nghiệm thu cổng G2")

Không có mã mới, trừ khi danh sách xe đổi.

- [ ] **Step 1 (Claude):** Tìm trên Sketchfab mô hình `CC-BY-4.0` hoặc `CC0` cho 5 xe (ưu tiên bản gốc ≤ 50 MB, material tách sơn/mâm/nội thất) và trên Wikimedia Commons ảnh có giấy phép cho cùng xe. Gửi chủ dự án bảng: xe · link mô hình · tác giả · giấy phép · dung lượng · link ảnh · tác giả ảnh · giấy phép ảnh. Xe không có mô hình đạt thì đề xuất mẫu khác cùng hãng; khi đó sửa `02_catalog.sql` (Claude).
- [ ] **Step 2 (chủ dự án):** Duyệt bảng, tải các mô hình bằng tài khoản Sketchfab của mình (Claude không tạo tài khoản), lưu ảnh chụp trang giấy phép theo `content-licensing.md`.
- [ ] **Step 3:** Chạy *DB deploy* cho `dev` rồi `demo` (migration Task 1); nạp lại `01_settings.sql` trên demo để có `display_currencies`. Thêm biến/secret cho `exchange-rates.yml` nếu thiếu (dùng chung `CRON_SECRET`, `DEMO_SITE_URL`), chạy tay một lần. Expected: xanh, demo có 2 dòng `exchange_rates`.
- [ ] **Step 4:** Với từng mô hình: `npm run glb:optimize` theo runbook (≤ 10 MB) rồi upload trong `/admin/cars/{id}` trên demo bằng tài khoản admin thật, nhập giấy phép; upload ảnh và ghi nguồn ảnh.
- [ ] **Step 5: Nghiệm thu G2**, ghi từng dòng vào `README.md` kèm bằng chứng:
  - Nhân viên thêm xe mới kèm GLB và xe hiện trên `/cars` → E2E `admin-cars.spec.ts` xanh trong CI + làm tay một lần trên demo.
  - Mỗi GLB ≤ 10 MB → báo cáo của `glb:optimize` và cột dung lượng trong bucket `car-models`.
  - LCP trang chi tiết ≤ 2,5 giây → Lighthouse (mobile và desktop) trên URL demo, ghi số.
  - Không lỗi truy cập AA trên `/cars`, `/cars/[slug]` → `a11y.spec.ts` xanh + Lighthouse Accessibility.
  - Mọi mô hình có giấy phép thương mại và nguồn → truy vấn `select slug, model_license, model_author from cars where glb_url is not null`.
- [ ] **Step 6: Commit** `docs: G2 acceptance record and content sources`.

---

## Thứ tự thực hiện

Task 1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 → 9 → 10 → 11 → 12 → 13 → 14 → 15 → 16.

- Task 10–11 (pipeline GLB) không phụ thuộc Task 2–9; có thể làm ngay sau Task 1. Task 16 Step 1–2 (tìm và tải mô hình) nên bắt đầu sớm, song song với Task 2, vì chờ chủ dự án.
- Task 12 → 13 → 14 phải theo thứ tự (dùng chung schema và `requireStaff`).

## Truy vết yêu cầu

| Yêu cầu | Task |
| --- | --- |
| FR-10 trang chi tiết: giá, thông số, tình trạng, ảnh, video, panorama | 5, 7, 8 |
| FR-11 tìm theo tên, lọc hãng/giá/năm/thân xe/nhiên liệu/tình trạng, sắp xếp | 1 (view), 5, 6 |
| FR-12 nhãn giữ chỗ/đã bán, không cho đặt cọc | 5 (`canDeposit`), 6, 7 |
| FR-23 yêu thích | 9 |
| FR-72 quy đổi ngoại tệ hằng ngày, ghi "tham khảo" | 2, 3, 4 |
| FR-73 đơn và thanh toán bằng VND | 2 (ngoại tệ chỉ hiển thị), Global Constraints |
| FR-90 thêm, sửa, ẩn xe; thông số, tuỳ chọn, vị trí | 12, 13 |
| FR-91 tải GLB và ảnh, kiểm loại tệp và dung lượng | 1, 10, 14 |
| NFR-03 GLB ≤ 10 MB, texture ≤ 2048, nén | 10, 11, 14, 16 |
| NFR-10 AA cho trang 2D | 6, 7, 15 |
| SRS 9.2 giấy phép mô hình | 1, 7, 11, 13, 16 |
| SRS 9.3 không liên kết hãng | 4 (chân trang), 11 (runbook) |
