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

## VNPay sandbox chỉ nhận kết nối từ Việt Nam

Kiểm ngày 2026-12-28: `sandbox.vnpayment.vn` trả lời máy chủ ở Việt Nam, còn máy ở nước khác (kể cả Nhật, nơi demo chạy) bị treo. Trên demo, khách vẫn đặt cọc được vì trình duyệt mở VNPay từ Việt Nam và VNPay tự báo kết quả về, nhưng lệnh hoàn tiền và lệnh hỏi kết quả hết giờ sau 10 giây. Nhân viên hoàn tiền ngoài website rồi bấm **Đã hoàn thủ công** trong đơn.

## Giới hạn tần suất và chính sách CSP

- **Giới hạn tần suất** nằm ở `src/lib/rate-limit.ts`, đếm trong bảng `rate_limits` (khoá là mã băm, không lưu email hay địa chỉ IP). Đăng nhập: 10 lần sai mỗi email từ một địa chỉ trong 15 phút. Bộ đếm lỗi thì khách vẫn đi tiếp, log ghi `rate limit not counted`. Mở khoá tay: `delete from public.rate_limits;`.
- Không giới hạn thông báo và trang quay về của VNPay: chúng có chữ ký, và chặn nhầm là mất tiền cọc của khách.
- Địa chỉ khách lấy từ `x-forwarded-for`. Vercel tự ghi tiêu đề này; đổi nơi chạy thì proxy ở đó phải làm như vậy.
- **CSP** nằm ở `src/lib/security-headers.ts`, chốt lúc build. Thêm dịch vụ ngoài (ảnh, script, cổng thanh toán) thì thêm địa chỉ vào đó, và đổi `VNPAY_PAY_URL` thì phải build lại. Script viết thẳng trong trang vẫn được phép vì trang dựng sẵn không dùng được nonce.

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
| `VNPAY_TMN_CODE`, `VNPAY_HASH_SECRET` | **không** | `.env.local` (để trống thì nút Đặt cọc khoá) | Production, khoá thử nghiệm | (không) |
| `CHATBOT_API_KEY` | **không** | `.env.local` (để trống thì chatbot chỉ dùng câu trả lời soạn sẵn) | Production | (không) |

Dùng **publishable key** (`sb_publishable_…`) và **secret key** (`sb_secret_…`) mới trong Dashboard → Project Settings → API Keys, không dùng `anon`/`service_role` JWT cũ. Lấy giá trị local bằng `npx supabase status`.

Không bao giờ đặt secret key vào biến có tiền tố `NEXT_PUBLIC_`; `src/lib/env.ts` chặn trường hợp này khi chạy.

## Dựng project thật (dev và demo)

Làm một lần cho mỗi project. Mục nào xong thì đánh dấu và ghi ngày.

1. **Tạo project** Supabase Free, region Singapore: `showroom-dev`, `showroom-demo`.
2. **Auth → URL Configuration**
   - Site URL: URL Vercel của môi trường (demo: Production, dev: URL preview cố định nếu có).
   - Redirect URLs: `<site>/auth/callback**` và `<site>/auth/confirm**` (có `**` vì ứng dụng gắn `?next=`). Project dev thêm wildcard preview của Vercel, ví dụ `https://showroom-*-<team>.vercel.app/**`.
3. **Auth → Emails**: dán `supabase/templates/confirmation.html` vào *Confirm signup* và `supabase/templates/recovery.html` vào *Reset password* (cùng tiêu đề như trong `supabase/config.jsonc`). Liên kết dạng `token_hash` mở được trên thiết bị khác với thiết bị đã đăng ký.
4. **SMTP riêng cho demo** (NFR-13): SMTP mặc định của Supabase chỉ gửi vài email mỗi giờ và chỉ tới thành viên team. Chọn dịch vụ có gói miễn phí khi làm, ghi tên và hạn mức vào đây.
   - **Đã chọn (2026-12-12): Gmail SMTP** — `smtp.gmail.com:587`, Username là địa chỉ Gmail, Password là App Password 16 ký tự (cần bật xác minh 2 bước), Sender email phải trùng địa chỉ Gmail. Hạn mức khoảng 500 thư/ngày. Brevo không dùng được. Lỗi `535 Username and Password not accepted` trong Auth logs nghĩa là App Password sai.
5. **Google**: tạo OAuth client trên Google Cloud, Authorized redirect URI `https://<ref>.supabase.co/auth/v1/callback`; dán Client ID/Secret vào Auth → Providers → Google.
   - Đã bật trên demo (2026-12-12). Consent screen đang ở chế độ Testing: chỉ email trong Test users đăng nhập được, muốn mở cho mọi người thì Publish app. Lỗi `invalid_client` trong Auth logs nghĩa là Client Secret trong Supabase sai.
6. **Migration**: chạy workflow *DB deploy* với `dev`, rồi `demo` (xem [backup-restore.md](backup-restore.md)).
7. **Dữ liệu mẫu cho demo**: nạp `supabase/seeds/01_settings.sql` và `02_catalog.sql` bằng `psql`. **Không** nạp `90_test_users.sql` (mật khẩu công khai).
8. **Admin thật**: đăng ký bằng email của bạn trên demo, xác minh, rồi chạy một lần trong SQL Editor: `update public.profiles set role = 'admin' where email = '<email>';` (SQL Editor chạy bằng `postgres` nên trigger chặn đổi vai trò cho phép).
9. **Vercel**: import repo; biến Production = khoá demo, Preview = khoá dev; `CRON_SECRET` chỉ ở Production.
   - **Vùng chạy hàm**: `vercel.json` đặt `regions: ["hnd1"]` (Tokyo), cạnh project demo. Mặc định là `iad1` (Mỹ), mỗi truy vấn Supabase mất khoảng 150 ms đi về.
10. **GitHub**: secrets, variables, environments theo [backup-restore.md](backup-restore.md); branch protection cho `main` với các check bắt buộc `quality`, `database`, `e2e`.

### Tình trạng (cập nhật 2026-12-09)

| Mục | dev | demo |
| --- | --- | --- |
| Project Supabase | `showroom-dev`, ref `rgereizaonpxpbrdbcbm`, Seoul (ap-northeast-2) | `showroom-demo`, ref `nksnwxfpkbsufagpnjsz`, Tokyo (ap-northeast-1) |
| Redirect URLs | `http://localhost:3000/auth/callback**`, `…/auth/confirm**`, `https://showroom-demo-*-boytays-projects.vercel.app/**` | Site URL `https://showroom-demo-theta.vercel.app`; `…/auth/callback**`, `…/auth/confirm**` |
| Mẫu email | đã dán mẫu xác nhận và đặt lại mật khẩu lên demo (2026-12-12) | |
| Vercel | preview của project `showroom-demo` | `https://showroom-demo-theta.vercel.app` (đội `boytays-projects`) |
| GitHub environment | `dev` + biến `SUPABASE_PROJECT_REF` | `demo` + biến `SUPABASE_PROJECT_REF`, BoyTay phải duyệt |

Biến repo đã có: `DEV_SUPABASE_URL`, `DEMO_SITE_URL`. Ruleset `main protection` trên `main`: bắt buộc PR (0 duyệt), check `quality`, `database`, `e2e`, chặn force-push.

Migration: dev đã chạy *DB deploy* ngày 2026-12-09 (8 migration, [run 48347886896](https://github.com/BoyTay/ShowRoomCar3D/actions/runs/48347886896)). Demo đã chạy cùng ngày, rồi nạp `01_settings.sql` + `02_catalog.sql` qua SQL Editor (5 xe, 45 tuỳ chọn). Keepalive xanh ([run 48349394372](https://github.com/BoyTay/ShowRoomCar3D/actions/runs/48349394372)).

Giai đoạn 2 (2026-12-20): *DB deploy* chạy 3 migration mới trên dev ([run 50616913169](https://github.com/BoyTay/ShowRoomCar3D/actions/runs/50616913169)) và demo ([run 50617032906](https://github.com/BoyTay/ShowRoomCar3D/actions/runs/50617032906)). Demo đã thêm `display_currencies` và đổi 2 xe sang Ferrari Roma, McLaren 720S Spider bằng SQL Editor. *Exchange rates* chạy tay lần đầu xanh, ghi 2 tỷ giá ([run 50618107414](https://github.com/BoyTay/ShowRoomCar3D/actions/runs/50618107414)). Token `SUPABASE_ACCESS_TOKEN` được tạo lại ngày 2026-12-20.
