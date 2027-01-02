# Hiếu Phan, showroom siêu xe 3D

Website showroom siêu xe 3D: xem xe, cấu hình, đặt lịch lái thử và đặt cọc. Next.js 16 + Supabase, giao diện tiếng Việt và tiếng Anh.

Kế hoạch: [`docs/superpowers/plans/2026-12-09-phase-1-nen-mong.md`](docs/superpowers/plans/2026-12-09-phase-1-nen-mong.md) (Giai đoạn 1 – Nền móng, xong) · [`docs/superpowers/plans/2026-12-20-phase-2-danh-muc-xe.md`](docs/superpowers/plans/2026-12-20-phase-2-danh-muc-xe.md) (Giai đoạn 2 – Danh mục xe, xong phần 2D, thiết kế ở [`docs/superpowers/specs/2026-12-20-phase-2-danh-muc-xe-design.md`](docs/superpowers/specs/2026-12-20-phase-2-danh-muc-xe-design.md)).

## Chạy trên máy

Cần Node 24 và Docker Desktop đang chạy.

```bash
npm ci
cp .env.example .env.local      # rồi điền khoá từ `npx supabase status`
npm run db:start                # Supabase local: Postgres, Auth, Storage, Mailpit
npm run dev                     # http://localhost:3000
```

Tài khoản thử (chỉ local và CI, mật khẩu `Showroom!Test2026`): `admin@showroom.test`, `staff@showroom.test`, `khach.a@showroom.test`, `khach.b@showroom.test`. Email xác minh và đặt lại mật khẩu xem ở Mailpit: http://127.0.0.1:54324.

## Lệnh

| Lệnh | Làm gì |
| --- | --- |
| `npm run typecheck` / `lint` / `format:check` | kiểm tra tĩnh |
| `npm test` | unit test (Vitest) |
| `npm run db:reset` | dựng lại DB local từ migration + seed |
| `npm run db:test` | test RLS và schema (pgTAP) |
| `npm run db:types` / `db:types:check` | sinh / kiểm `src/types/database.ts` |
| `npm run build && npm run e2e` | E2E (Playwright) trên bản build |
| `npm run check:bundle` | quét bí mật trong bundle trình duyệt (sau build) |
| `npm run glb:fixtures` | sinh lại tệp mẫu GLB và ảnh cho unit test (`tests/fixtures`) |
| `npm run glb:optimize -- <vào> <ra.glb> [--map …] [--list]` | chuẩn hoá mô hình GLB (xem runbook GLB) |

## Đặt cọc qua VNPay

Website chỉ dùng cổng **thử nghiệm** (sandbox) của VNPay, không có tiền thật. Khi chưa có khoá, nút Đặt cọc tự khoá lại.

| Biến môi trường | Lấy ở đâu |
| --- | --- |
| `VNPAY_TMN_CODE`, `VNPAY_HASH_SECRET` | email của VNPay sau khi đăng ký ở `https://sandbox.vnpayment.vn/devreg/` |

- Điền trong `.env.local` khi chạy trên máy và trong Vercel cho bản demo. Không gửi khoá qua chat, không commit.
- Địa chỉ nhận tin báo (IPN) để khai với VNPay: `https://<tên miền>/api/payments/webhook/vnpay`. Máy cá nhân không nhận được IPN, nên khi khách quay về, máy chủ hỏi lại VNPay.
- Thử không cần khoá: `node scripts/fake-vnpay.mjs` mở một cổng giả ở `localhost:4010`; các biến cần đặt nằm đầu tệp đó. Các bài E2E `deposit.spec.ts` và `order-refunds.spec.ts` tự chạy cổng này.
- Hoàn tiền: khách hủy trong 24 giờ, hoặc showroom hủy, thì máy chủ gửi lệnh hoàn tới VNPay ngay. VNPay từ chối hoặc không trả lời thì khoản đó nằm ở `/admin/orders?show=refund`, nhân viên bấm Hoàn tiền lại. Gửi lại không làm hoàn tiền hai lần.
- Tỷ lệ cọc (1 đến 50%) và thời gian giữ xe (5 đến 60 phút): quản trị viên chỉnh ở cuối trang `/admin/orders`.
- Mọi lần hủy, hoàn tiền, ghi nhận đã bán và đổi quy định đều ghi vào `audit_logs`.
- Đơn quá hạn được `pg_cron` đóng mỗi phút trong cơ sở dữ liệu (việc `expire-orders`).

## Chatbot

- Có `CHATBOT_API_KEY` ([tạo ở Groq](https://console.groq.com/keys)) thì trợ lý trả lời bằng AI, sau khi khách đồng ý. Không có khóa, hết hạn mức hoặc lỗi thì dùng câu trả lời soạn sẵn từ dữ liệu xe.
- Đổi nhà cung cấp: đặt thêm `CHATBOT_API_URL` (dịch vụ theo kiểu chat completions của OpenAI), `CHATBOT_MODEL` (nhiều mô hình cách nhau bằng dấu phẩy, hết hạn mức thì hỏi mô hình kế tiếp) và `CHATBOT_PROVIDER`. Tên ở biến cuối hiện cho khách khi xin đồng ý.
- Câu trả lời của AI có số tiền hoặc phần trăm không nằm trong dữ liệu thì bị bỏ, khách nhận câu soạn sẵn.
- Thử không cần khóa: `node scripts/fake-ai.mjs`, các biến nằm đầu tệp đó.

## Lịch lái thử

- Khách đặt từ trang xe: mỗi lượt 1 giờ, thứ hai đến thứ bảy, 8:00 đến 17:00 (giờ Việt Nam), trước ít nhất 2 giờ và tối đa 14 ngày. Mỗi khách có tối đa 3 lịch sắp tới, mỗi xe một lịch.
- Quy tắc nằm ở `private.is_test_drive_slot` trong cơ sở dữ liệu và `src/lib/bookings/slots.ts`. Đổi giờ mở cửa thì sửa cả hai.
- Nhân viên xác nhận, đổi giờ, từ chối và ghi nhận đã lái thử ở `/admin/bookings`. Xe chuyển sang đã bán thì các lịch sắp tới của xe tự bị từ chối.
- Website chưa gửi email. Khách xem kết quả ở `/account/bookings`.

## Tài liệu vận hành

- [Môi trường và biến](docs/runbooks/environments.md)
- [Sao lưu, khôi phục, triển khai migration](docs/runbooks/backup-restore.md)
- [Chuẩn hoá mô hình GLB](docs/runbooks/glb-pipeline.md)
- [Giấy phép và ghi nguồn nội dung](docs/runbooks/content-licensing.md)
- [Quyết định: nguồn schema](docs/decisions/0001-schema-source.md)

## Nghiệm thu cổng G1

| Tiêu chí | Cách kiểm | Kết quả |
| --- | --- | --- |
| 100% bảng bật RLS, 0 lỗi pgTAP | job `database` của CI (`supabase/tests/00_rls_coverage.test.sql` + 6 tệp khác) | Local: 97/97. CI xanh trên [PR 1](https://github.com/BoyTay/ShowRoomCar3D/pull/1). Migration đã chạy trên dev và demo. |
| Đăng ký, xác minh email, đăng nhập (cả Google) chạy trên demo | làm tay trên URL demo | Local: luồng email đã chạy (E2E + tay). Demo (2026-12-12): đăng ký và xác minh email qua Gmail SMTP, đăng nhập Google đều chạy. |
| Khôi phục được một bản pg_dump lên project dev | `restore-drill.yml`, rồi khôi phục tay theo runbook | Local: 5 xe, 22 bảng, 5 người dùng. Hosted: backup demo mã hoá và khôi phục thử xanh, 5 xe, 22 bảng ([run 48351634055](https://github.com/BoyTay/ShowRoomCar3D/actions/runs/48351634055)). |
| Không có secret key trong bundle trình duyệt | bước `check-client-bundle` trong job `quality` | Local và CI: sạch (đã thử cài khoá giả để chắc bộ quét bắt được). |

## Nghiệm thu cổng G2

Đo ngày 2026-12-20 trên demo `https://showroom-demo-theta.vercel.app`, sau khi merge [PR 6](https://github.com/BoyTay/ShowRoomCar3D/pull/6).

| Tiêu chí | Cách kiểm | Kết quả |
| --- | --- | --- |
| Nhân viên thêm xe mới kèm GLB, xe hiện trên `/cars` | E2E `admin-cars.spec.ts` trong CI | Đạt ở E2E: CI xanh trên PR 6 (upload `ok.glb` + ảnh bìa, xe hiện trên `/cars`). Chưa làm tay trên demo vì chưa có mô hình hợp lệ (dòng cuối). |
| Mỗi GLB ≤ 10 MB | `inspectGlb` chặn khi upload, `glb:optimize` | Đạt về cơ chế: server từ chối tệp > 10 MB, texture > 2048, không nén, tài nguyên ngoài. Chưa có GLB nào trên demo. |
| LCP trang chi tiết ≤ 2,5 giây | Lighthouse 12 trên `/cars/ferrari-roma-2020` | Đạt (đo lại 2026-12-21 sau [PR 8](https://github.com/BoyTay/ShowRoomCar3D/pull/8) và [PR 9](https://github.com/BoyTay/ShowRoomCar3D/pull/9)). Mobile (giả lập 4G chậm), 6 lần đo: LCP 1,86 đến 2,78 s, trung vị 2,25 s, Performance 96 đến 100, CLS 0. Desktop: LCP 0,6 s, Performance 100. Lần đo đầu 2026-12-20 được 2,6 đến 3,1 s, do server chạy ở Mỹ và ảnh lớn chỉ có trong phần tải động. |
| Không lỗi truy cập AA trên `/cars`, `/cars/[slug]` | `a11y.spec.ts` (axe, WCAG 2.2 AA) + Lighthouse Accessibility | Đạt: axe 0 lỗi trên 4 trang trong CI. Lighthouse Accessibility 100 trên cả hai trang. |
| Mọi mô hình có giấy phép thương mại và nguồn | `select slug, model_license, model_author from cars where glb_url is not null` | Đạt: 0 dòng, chưa gắn mô hình nào. CSDL chặn `glb_url` khi thiếu giấy phép. Cả 5 mô hình "CC-BY" ứng viên trên Sketchfab đều bị loại vì là bản lấy từ game (CSR Racing 2, Assetto Corsa) hoặc sai đời xe. Sẽ tìm lại trước Giai đoạn 3. |

Còn mở: mô hình 3D có giấy phép thật.

## Nghiệm thu cổng G3

Đo ngày 2026-12-22 trên demo `https://showroom-demo-theta.vercel.app`, sau khi merge [PR 18](https://github.com/BoyTay/ShowRoomCar3D/pull/18) và tải 5 mô hình mới lên. Máy đo: laptop có Intel UHD Graphics và RTX 5060. 4G chậm là 1,44 Mbit/s, trễ 562 ms, CPU chậm 4 lần.

| Tiêu chí | Cách kiểm | Kết quả |
| --- | --- | --- |
| Khung hình đầu của sảnh ≤ 5 giây trên 4G giả lập | mốc `lobby-first-frame`, bộ nhớ đệm trống | **Sát ngưỡng trên 4G chậm:** đo lại sau [PR 20](https://github.com/BoyTay/ShowRoomCar3D/pull/20), 11 lần được 4,75 đến 5,24 s, trung vị 5,0 s (trước đó 6,3 đến 6,6 s). Một lần khác, lượt đầu sau khi trang không có khách, mất 12,3 s và không tính vào trung vị. 4G nhanh (8,1 Mbit/s, trễ 165 ms, CPU chậm 4 lần), đo trước PR 20: 2,5 đến 2,6 s. |
| ≥ 30 FPS trên đồ hoạ tích hợp | `/?debug=fps`, ép Chromium dùng Intel UHD, 1366×768 | Đạt: sảnh 43 FPS trở lên khi đứng yên, thấp nhất 32 FPS khi xoay. Phòng xem xe khoảng 60 FPS khi xoay. |
| Tổng tải trước ≤ 15 MB | byte qua mạng trong 30 giây đầu, không thao tác | Đạt: 12,5 MB ở tốc độ mạng đầy đủ. |
| LCP mobile ≤ 2,5 giây | Lighthouse 12 mobile, 5 lần sau PR 20, trung vị | Đạt: `/` 2,31 s (1,54 đến 2,43), `/cars/solvane-aria-gt-2025` 2,19 s (1,74 đến 2,48). |
| Tắt WebGL thì vào lưới 2D | E2E `lobby.spec.ts` | Đạt trong CI. |
| Chạy trên Chrome, Edge, Firefox, Safari | mở sảnh và phòng xem xe trên demo | Đạt: Chrome 159, Edge 159, Firefox 159 và WebKit 27.2 (bản Playwright, thay Safari) đều mở được sảnh, phòng xem xe, chụp ảnh, không lỗi. Chưa thử Safari trên máy Apple thật. |

Còn mở: khung hình đầu trên 4G chậm mới ở sát ngưỡng, và lượt mở đầu tiên sau khi trang không có khách có lúc rất chậm.

## Nghiệm thu giao diện mới

Đo ngày 23/12/2026 trên demo `https://showroom-demo-theta.vercel.app`, sau khi merge [PR 28](https://github.com/BoyTay/ShowRoomCar3D/pull/28), có đủ 20 ảnh xe thật.

| Tiêu chí | Cách kiểm | Kết quả |
| --- | --- | --- |
| LCP mobile ≤ 2,5 giây | Lighthouse 12 mobile, 5 lần, trung vị | `/` đạt: 2,25 s. `/cars` chưa đạt: 3,28 s. Trang chi tiết chưa đạt: 3,09 s. Trước PR 27: 2,66 s, 3,51 s và 3,25 s. |
| Khung hình đầu của sảnh ≤ 5 giây trên 4G chậm | mốc `lobby-first-frame`, bộ nhớ đệm trống, 5 lượt | Chưa đạt: 5,94 đến 6,00 s, riêng lượt đầu 13,5 s. Trước PR 27: 5,18 đến 5,20 s, riêng lượt đầu 12,5 s. Chưa rõ vì sao chậm hơn. |
| Không lỗi truy cập AA | `a11y.spec.ts` trong CI, Lighthouse Accessibility | Đạt: CI không báo lỗi, Lighthouse 100 điểm ở `/`, `/cars` và trang chi tiết. |
| Phông chữ ≤ 60 KB | tổng tệp phông tải trước cho trang tiếng Việt | Đạt: 59,9 KB. |
| Không còn lỗi thiết kế theo impeccable | `impeccable detect` trên 4 trang demo, 1280 và 390 px | Đạt: 0 lỗi. Trên mã nguồn có 1 cảnh báo nhầm (dấu tích của ô chọn). |
| Hiển thị đúng ở 390, 768, 1440 px | xem ảnh chụp các trang chính | Đạt. |

Hai mục chưa đạt (LCP của `/cars` và trang chi tiết, khung hình đầu của sảnh) được làm tiếp ở đợt 2, kết quả ở mục dưới.

## Nghiệm thu giao diện đợt 2

Đo ngày 24/12/2026 trên demo `https://showroom-demo-theta.vercel.app`, sau khi merge [PR 37](https://github.com/BoyTay/ShowRoomCar3D/pull/37). 4G chậm là 1,44 Mbit/s, trễ 562 ms, CPU chậm 4 lần.

| Tiêu chí | Cách kiểm | Kết quả |
| --- | --- | --- |
| LCP mobile ≤ 2,5 giây | Lighthouse 12 mobile, trung vị (`/cars` 8 lần, hai trang kia 3 lần) | Trang chi tiết đạt: 1,73 s. `/cars` chưa đạt: 2,63 s (2,47 đến 2,77). `/` chưa đạt: 2,78 s (2,09 đến 2,95). Trước PR 37, `/` là 2,87 s |
| Khung hình đầu của mặt tiền 3D ≤ 5 giây trên 4G chậm | mốc `facade-first-frame`, bộ nhớ đệm trống, 3 lần | Chưa đạt: 6,12 s và 6,15 s, riêng lượt đầu 13,3 s. Trước PR 37: 6,98 s và 7,01 s, riêng lượt đầu 14,5 s |
| Cảnh đi vào ≥ 30 FPS trên đồ hoạ tích hợp | bản build trên máy, ép Chromium dùng Intel UHD, 1366×768, 3 lần | Đạt: 60 FPS khi đứng ngoài và khi đi vào, giây chậm nhất trong sảnh 59 FPS |
| Mã thêm vào trang khách ≤ 15 KB, không tính cảnh 3D | bản build trên máy, JS và CSS nén brotli, so với bản trước đợt 2 | Đạt: thêm 5,6 KB ở `/cars`, 5,3 KB ở trang chi tiết |
| Chuyển động có bản rút gọn, dùng được bằng bàn phím, không lỗi AA | `motion.spec.ts`, `lobby.spec.ts`, `a11y.spec.ts`, Lighthouse Accessibility | Đạt: 78/78 bài E2E, Lighthouse 100 ở cả ba trang |
| Không còn lỗi thiết kế theo impeccable | bản build trên máy, `impeccable detect` trên `/`, `/cars`, trang chi tiết, `/login` | Đạt: 0 lỗi. Trên mã nguồn có 2 cảnh báo nhầm (dấu tích của ô chọn, vạch mặt kính trong sơ đồ sảnh) |

Còn mở: LCP của `/` và `/cars` vượt ngưỡng 0,1 đến 0,3 giây, và khung hình đầu của cảnh 3D trên 4G chậm. Trong lúc 3D đang tải, khách thấy ảnh chụp mặt tiền.
