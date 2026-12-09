# Giai đoạn 1 – Các quyết định khi thực hiện và việc để sau

Ghi lại mọi chỗ làm khác kế hoạch [`2026-12-09-phase-1-nen-mong.md`](2026-12-09-phase-1-nen-mong.md), lý do, và cái giá nếu quyết định sai. Theo thứ tự thực hiện.

## Quyết định

| # | Task | Quyết định | Lý do | Nếu sai thì |
| --- | --- | --- | --- | --- |
| 1 | Chuẩn bị | Làm thẳng trên nhánh `claude/project-thread-r5wgtv`, không tạo worktree | Chỉ tạo worktree khi bạn yêu cầu | Không ảnh hưởng |
| 2 | 1 | Dùng npm thay pnpm | corepack không ghi được vào Program Files, shim pnpm 12 hỏng trên máy này | Đổi lại pnpm sau, tốn một lần đổi lockfile |
| 3 | 1 | Bảo vệ nhánh `main` dời sang Task 16 | Là thay đổi trên GitHub, bạn nên thấy trước | `main` chưa được bảo vệ cho tới khi bật |
| 4 | 1 | Thêm `.gitattributes` (eol=lf) | Windows đổi CRLF làm prettier báo lỗi | Không ảnh hưởng |
| 5 | 2 | `publicEnv()` là hàm gọi lúc cần | Đọc env lúc import làm hỏng `next build` khi thiếu biến | Không ảnh hưởng |
| 6 | 2 | CLI v3 dùng `config.jsonc`; Google tắt ở local | Chưa có OAuth client; bật trên project thật ở Task 16 | Google chỉ thử được trên demo |
| 7 | 3 | Helper pgTAP là `_helpers.psql`, nạp bằng `\ir` | Tránh pg_prove chạy nó như một test | Không ảnh hưởng |
| 8 | 3 | Migration gốc thu hồi quyền mặc định của anon/authenticated | CLI local tự cấp ALL kể cả TRUNCATE; test phủ RLS bắt được | Không ảnh hưởng |
| 9 | 5 | Anon đọc `profiles` phải lỗi 42501 (chặt hơn kế hoạch) | Không cấp quyền gì cho anon | Không ảnh hưởng |
| 10 | 5 | Trigger chặn đổi vai trò cho phép postgres/service_role | Admin đổi vai trò qua server; đã thử REST PATCH bị 42501 | Không ảnh hưởng |
| 11 | 4 | Sửa domain `i18n_text` ngay trong migration gốc | Thiếu khoá vi/en vẫn lọt; migration chưa triển khai ở đâu | Không ảnh hưởng |
| 12 | 6 | Fixture xe dùng chung cho test 30–60 | Tránh lặp dữ liệu test | Không ảnh hưởng |
| 13 | 6 | Lịch lái thử: cấp UPDATE theo cột, khách chỉ được huỷ | Theo mô hình quyền của SRS | Xem việc để sau số 4 |
| 14 | 7 | `webhook_events` không cấp quyền nào, kể cả admin | Bảng chỉ server dùng | Không ảnh hưởng |
| 15 | 9 | `gen types` bỏ cờ `--local`; tệp types bỏ qua prettier | CLI v3 bỏ cờ; so sánh bản thô | Không ảnh hưởng |
| 16 | 10 | i18n dùng `next/root-params` | Khuyến nghị hiện tại của next-intl, chạy với cacheComponents | Xem số 23 |
| 17 | 10 | Thêm trang 404 toàn cục song ngữ | Layout gốc nằm dưới `[locale]` | Không ảnh hưởng |
| 18 | 10 | Font Inter thay Geist | Geist thiếu dấu tiếng Việt | Không ảnh hưởng |
| 19 | 10 | Chọn ngôn ngữ bằng `<select>` thường | Ít phụ thuộc; làm đẹp ở đợt giao diện | Chỉ thẩm mỹ |
| 20 | 11 | Tạo `getCurrentUser` ngay ở Task 11 | Header và cổng tài khoản cần nó | Không ảnh hưởng |
| 21 | 11 | Trang đồng ý điều khoản ở `/consent`, không ở `/account/consent` | Tránh vòng chuyển hướng của chính cổng tài khoản | Dời một route |
| 22 | 11 | Mọi Server Action xác thực trong một tệp; form gốc + `useActionState` | Ít phụ thuộc, chạy cả khi chưa có JS | Kiểm tra phía trình duyệt đơn giản hơn |
| 23 | 11 | i18n quay về header locale khi chạy trong Server Action | Server Action không đọc được root params; đăng ký bị lỗi khi thử tay | Action không có header locale sẽ ra 404 |
| 24 | 11 | Luật lint chuỗi cứng chỉ xét alt/title/placeholder/aria-label và bỏ qua `t.rich` | Chế độ trong kế hoạch báo cả `href`, `name` | Chuỗi hiển thị ở thuộc tính khác có thể lọt |
| 25 | 11 | Redirect URL dùng glob `/auth/callback**` | Ứng dụng gắn thêm `?next=` | Project thật phải đặt glob y hệt (đã ghi runbook) |
| 26 | 11 | Chuyển hướng khi chưa đăng nhập làm ở `proxy.ts` kèm `?next=` | Giữ trang đích sau đăng nhập | Kiểm hai lần mỗi request, rẻ |
| 27 | 12 | Bản dump dữ liệu chỉ lấy `public` và `auth` | Bảng nội bộ của Storage không khôi phục được (phát hiện khi thử khôi phục) | Không sao lưu metadata Storage (tệp vốn không có) |
| 28 | 12 | CLI v3: `--remote=<url>`, `db push --remote --yes` | CLI v3 bỏ `--db-url` | Không ảnh hưởng |
| 29 | 12 | Backup dùng secret cấp repo, không dùng environment `demo` | `demo` cần người duyệt, sẽ chặn mọi bản sao lưu đêm | Mọi workflow trong repo đọc được `DEMO_DB_URL` |
| 30 | 12 | Thử khôi phục vào một stack Supabase trống trên runner | Giống project mới trên cloud | Khác chút ít so với khôi phục thật |
| 31 | 12 | CLI ghim qua `npm ci` | Một chỗ ghim, cùng bản với local | Job chậm hơn chút |
| 32 | 13 | Thêm action `updateAvatar`; server tự dựng URL ảnh | Không tin URL từ trình duyệt | Thêm một lượt gọi mỗi lần tải ảnh |
| 33 | 13 | `updateProfile` nhận chuỗi thường, Zod kiểm | Dữ liệu từ trình duyệt không đáng tin | Không ảnh hưởng |
| 34 | 13 | Test Storage bật `allow_delete_query` | Storage chặn xoá bằng SQL; test nhắm RLS | Chỉ trong test |
| 35 | 13 | Lint cho phép hàm dịch thứ hai (`tAuth`, `tLang`) | Dùng namespace khác | Hàm tên kiểu `tFoo` có chuỗi cứng có thể lọt |
| 36 | 14 | `setUserRole` đọc vai trò cũ trước để ghi audit | Cần `from` trong audit | Thêm một truy vấn |
| 37 | 14 | Thêm `ilikeAnyFilter` có test | Từ khoá tìm kiếm đi vào biểu thức `or=` của PostgREST, phải thoát ký tự | Không ảnh hưởng |
| 38 | 14 | Trang quản trị trả 404 "mềm" (HTTP 200 + noindex, không lộ dữ liệu) | `notFound()` chạy trong Suspense khi bật cacheComponents | Mã trạng thái khác kế hoạch; không lộ gì (đã kiểm) |
| 39 | 14 | Thêm trang `/admin` tổng quan; giờ hiển thị Asia/Ho_Chi_Minh | Nhân viên cần trang vào | Không ảnh hưởng |
| 40 | 15 | Quét bundle tìm *giá trị* khoá, không tìm chữ `sb_secret_` trần | supabase-js và `env.ts` chứa chữ đó để chặn | Khoá dạng lạ có thể lọt |
| 41 | 15 | E2E kiểm 404 bằng nội dung + noindex | Theo quyết định 38 | Như 38 |
| 42 | 15 | CI ghi `.env.local` bằng script riêng | Thử được ở local | Không ảnh hưởng |
| 43 | 15 | Bắt buộc check `e2e` trên `main` dời sang Task 16 | Là thiết lập GitHub | Có thể merge khi e2e đỏ cho tới khi bật |
| 44 | 15 | Đổi `vitest.config.ts` thành `.mts` | Hết cảnh báo của Vite | Không ảnh hưởng |
| 45 | 16 | Làm trước phần mã của Task 16 (mẫu email `token_hash`, README, checklist) | Phần tài khoản cần bạn | Không ảnh hưởng |
| 46 | Review | Giữ nguyên các mục reviewer để ngoài phạm vi (luật đơn hàng/chat của GĐ sau, nhân viên xem SĐT, đổi mật khẩu không hỏi mật khẩu cũ, `*` trong tìm kiếm admin, secret trên dòng lệnh CI) | Hợp lý cho GĐ1 | Xem lại ở giai đoạn có tính năng đó |

## Đã sửa sau review độc lập

1. **Chuyển hướng ra trang ngoài qua `next`** (nghiêm trọng): `/login?next=/%09/evil.com` đưa người dùng sang trang khác sau khi đăng nhập, vì trình duyệt bỏ ký tự tab/xuống dòng. Đã chặn ký tự điều khiển và kiểm lại bằng cách phân giải URL. Có test đơn vị và E2E.
2. **Keepalive vẫn xanh khi bị chuyển hướng (3xx)**: nay chỉ chấp nhận đúng HTTP 200 và `"ok":true` (`scripts/ci/expect-200.sh`).
3. **Người dùng tự đặt `avatar_url` thành URL bất kỳ qua API**: đã thu hồi quyền cột, chỉ server ghi.

## Việc nhỏ để sau

1. Hai admin cùng lúc hạ quyền nhau có thể không còn admin nào; xoá `auth.users` của admin cũng vượt qua chặn.
2. Đổi vai trò và ghi audit chưa nằm trong một giao dịch.
3. Người dùng tự đặt được `terms_accepted_at` thành thời điểm bất kỳ.
4. Lịch lái thử: khách có thể ghi `staff_note` và đổi giờ khi huỷ.
5. Người viết đánh giá đổi được `car_id`; nhân viên sửa được nội dung yêu cầu tư vấn của khách.
6. Lỗi và mặc định ở `/auth/callback`, `/auth/confirm` luôn về đường dẫn tiếng Việt; cổng tài khoản bỏ mất `next`.
7. Quét bundle chưa quét HTML dựng sẵn trong `.next/server/app`.
8. Bộ lọc của proxy bỏ qua mọi đường dẫn bắt đầu bằng `api`/`auth` hoặc có dấu chấm.
9. Đổi định dạng ảnh đại diện để lại tệp cũ trong Storage.
