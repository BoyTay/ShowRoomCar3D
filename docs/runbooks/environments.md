# Môi trường

| Môi trường | Supabase | Next.js | Dùng để |
| --- | --- | --- | --- |
| local | Supabase CLI trong Docker (`npm run db:start`) | `npm run dev` | phát triển, test pgTAP, E2E |
| dev | project Supabase Free `showroom-dev` | Vercel Preview (mỗi PR) | thử migration trước, bản xem trước PR |
| demo | project Supabase Free `showroom-demo` | Vercel Production (nhánh `main`) | bản demo công khai, portfolio |

## Công cụ

- Node 24, npm (lockfile `package-lock.json`).
- Supabase CLI **3.5.0**, ghim trong `devDependencies`, gọi bằng `npx supabase …`. CLI v3 dùng `supabase/config.jsonc`, mặc định chạy local và hỏi trước khi đổi project thật.
- Docker Desktop phải chạy trước `npm run db:start`.

## Cổng local (từ `supabase status`)

| Dịch vụ | Địa chỉ |
| --- | --- |
| API | http://127.0.0.1:54321 |
| Postgres | postgresql://postgres:postgres@127.0.0.1:54322/postgres |
| Studio | http://127.0.0.1:54323 |
| Mailpit (email thử) | http://127.0.0.1:54324 |

## Biến môi trường

| Biến | Công khai? | local | Vercel | GitHub Secrets |
| --- | --- | --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | có | `.env.local` | Production = demo, Preview = dev | |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | có | `.env.local` | như trên | `DEV_PUBLISHABLE_KEY` (keepalive) |
| `NEXT_PUBLIC_SITE_URL` | có | `.env.local` | URL của môi trường | |
| `SUPABASE_SECRET_KEY` | **không** | `.env.local` | như trên | |
| `CRON_SECRET` | **không** | `.env.local` | Production | `CRON_SECRET` |

Dùng **publishable key** (`sb_publishable_…`) và **secret key** (`sb_secret_…`) mới trong Dashboard → Project Settings → API Keys, không dùng `anon`/`service_role` JWT cũ. Lấy giá trị local bằng `npx supabase status`.

Không bao giờ đặt secret key vào biến có tiền tố `NEXT_PUBLIC_`; `src/lib/env.ts` chặn trường hợp này khi chạy.
