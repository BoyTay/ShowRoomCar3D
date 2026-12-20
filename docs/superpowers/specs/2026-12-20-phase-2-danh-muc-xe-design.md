# Giai đoạn 2 – Danh mục xe và quản trị nội dung – Thiết kế

Ngày: 2026-12-20 · Trạng thái: **đã chốt nguồn tỷ giá và ngoại tệ (2026-12-20); điểm xe ban đầu theo đề xuất, chờ xác nhận** · Nguồn: SRS (gốc repo), kế hoạch 6 giai đoạn (https://claude.ai/artifact/EpqzkXUTE9MoC29PZRNTGr) mục "Giai đoạn 2", kế hoạch và quyết định Giai đoạn 1 trong `docs/superpowers/plans/`.

## 1. Mục đích

Nhân viên đưa được xe thật lên hệ thống (thông số, mô tả hai thứ tiếng, ảnh, video, panorama, mô hình GLB đã chuẩn hoá kèm giấy phép). Khách tìm, lọc, xem chi tiết và lưu yêu thích ở giao diện 2D, thấy giá quy đổi ngoại tệ để tham khảo. Đây là dữ liệu đầu vào cho sảnh 3D (GĐ3) và luồng đặt cọc (GĐ4). Bản demo sau GĐ2 đã dùng được làm portfolio dạng "showroom 2D".

**Yêu cầu phủ:** FR-10, FR-11, FR-12, FR-23, FR-72, FR-73, FR-90, FR-91 · NFR-03, NFR-10.

**Cổng G2:** nhân viên thêm một xe mới kèm GLB và xe hiện trên `/cars` · mỗi GLB ≤ 10 MB · LCP trang chi tiết ≤ 2,5 giây · không có lỗi truy cập mức AA trên `/cars` và `/cars/[slug]`.

## 2. Mục tiêu, ngoài phạm vi, điều cấm

**Mục tiêu**
- `/admin/cars` (và trang phụ hãng, mẫu xe): thêm, sửa, ẩn/hiện xe; thông số; mô tả vi/en; ảnh, video, panorama; GLB và giấy phép; tuỳ chọn cấu hình theo mẫu xe; toạ độ slot nhập tay.
- Pipeline GLB: script chuẩn hoá chạy trên máy + kiểm tra tự động khi upload.
- `/cars` lưới 2D có tìm, lọc, sắp xếp, phân trang; trạng thái lọc trên URL.
- `/cars/[slug]` chi tiết: giá, thông số, tình trạng, thư viện ảnh/video, panorama, nhãn trạng thái, dòng ghi nguồn mô hình.
- Yêu thích: nút trên thẻ xe và trang chi tiết, trang `/account/favorites`.
- Tỷ giá hằng ngày, bộ chọn tiền tệ, ghi rõ "giá tham khảo".

**Ngoài phạm vi (giai đoạn sau)**
- Sảnh 3D, xem mô hình 3D trên trang chi tiết, xem trước GLB trong admin (GĐ3).
- Đổi màu trên mô hình, giá tổng theo tuỳ chọn, lưu cấu hình (GĐ5). GĐ2 chỉ *quản lý* dữ liệu tuỳ chọn.
- Đặt cọc thật, lái thử (GĐ4): GĐ2 chỉ có hàm `canDeposit(car)` có test và vùng nút hành động hiển thị theo trạng thái.
- So sánh xe, Open Graph (GĐ5), kéo thả toạ độ (GĐ5), giới hạn tần suất (GĐ4).

**Điều cấm (làm vậy là thất bại dù chạy được)**
- Có xe công khai mang GLB mà không có giấy phép cho phép thương mại (SRS 9.2, R4).
- Lưu hay tính tiền bằng ngoại tệ (FR-73). Ngoại tệ chỉ là con số hiển thị.
- Khoá bí mật hoặc URL ký có quyền ghi lọt sang người không phải nhân viên.
- Thiết kế buộc phải tải GLB qua máy chủ Next.js (vượt giới hạn Vercel, tốn egress gấp đôi).

## 3. Ràng buộc đã kiểm

| Ràng buộc | Nguồn | Hệ quả |
| --- | --- | --- |
| Vercel Hobby giới hạn thân request 4,5 MB | tài liệu Vercel Functions | Trình duyệt tải tệp thẳng lên Supabase Storage bằng signed upload URL do Server Action cấp |
| Supabase Free: tệp ≤ 50 MB, lưu trữ 1 GB, egress 5 GB + 5 GB cached/tháng, vượt thì bị giới hạn chứ không tính tiền | supabase.com/pricing, docs file-limits (đọc 2026-12-20) | Giới hạn theo bucket: GLB 10 MB, ảnh 5 MB, video 30 MB. Theo dõi egress ở Dashboard; giữ URL tệp sau một hàm để đổi sang CDN ở GĐ6 |
| Nén Draco/Meshopt và thu nhỏ texture cần `sharp`/wasm, chạy lâu | gltf-transform docs | Không chuẩn hoá trên Vercel; chạy script trên máy nhân viên |
| Bảng, RLS, enum danh mục đã có từ GĐ1 | `supabase/migrations/*_catalog.sql` | GĐ2 chỉ thêm migration nhỏ (bucket, view, ràng buộc giấy phép) |
| Next 16 với `cacheComponents`, next-intl qua root params | `next.config.ts`, rulings GĐ1 số 16, 23 | Trang danh sách đọc `searchParams` trong Suspense; đọc docs Next trong `node_modules/next/dist/docs/` trước khi viết |
| open.er-api.com trả tỷ giá gốc VND chỉ 2 chữ số có nghĩa (AUD = 6.0e-5) | gọi thử 2026-12-20 | Lấy gốc USD rồi tính `rate_per_vnd = rates[X] / rates[VND]` |

## 4. Các hướng đã cân nhắc

**4.1. Pipeline GLB**

| Hướng | Ưu | Nhược | Chọn |
| --- | --- | --- | --- |
| A. Script trên máy (`npm run glb:optimize`) + máy chủ kiểm tra tệp sau khi upload | Không tốn hạ tầng; kết quả lặp lại được; máy chủ chỉ đọc header GLB, nhẹ | Nhân viên phải chạy một lệnh trước khi upload | **Chọn** |
| B. Upload GLB gốc, máy chủ tự nén | Nhân viên chỉ việc upload | Vượt giới hạn 4,5 MB/thời gian chạy của Vercel; GLB gốc Sketchfab thường > 50 MB | Loại |
| C. Commit GLB vào repo, GitHub Action nén rồi đẩy lên Storage | Tự động, có lịch sử | Tệp nhị phân lớn trong git; nhân viên không thao tác được từ trang quản trị | Loại |

**4.2. Ghi dữ liệu trong admin**: Server Action dùng client theo phiên của nhân viên (RLS "staff write" có sẵn quyết định quyền), còn `audit_logs` ghi bằng client admin như GĐ1 (`writeAudit`). Loại hướng "mọi ghi đều qua secret key" vì bỏ qua RLS, mất một lớp bảo vệ.

**4.3. Tìm kiếm theo tên**: xe không có cột tên (tên = hãng + mẫu + năm). Chọn một **view `car_cards`** (`security_invoker = true`) gộp hãng, mẫu, thông số chính, ảnh đại diện và cột `search_name`; trang `/cars` lọc trên view qua PostgREST. Loại hướng full-text search (thừa với vài chục xe) và hướng lọc ở Node (không phân trang được).

**4.4. Ảnh**: chọn **thu nhỏ ngay trên trình duyệt trước khi upload** (canvas → WebP, bản lớn ≤ 1920 px và bản nhỏ 640 px), hiển thị bằng `next/image` với `unoptimized` và kích thước cố định. Loại Supabase Image Transformation (chỉ gói Pro) và tối ưu ảnh của Vercel (hạn mức hằng tháng, khó đoán).

## 5. Thiết kế

**5.1. CSDL (một migration `catalog_assets`)**
- Bucket `car-models` (công khai đọc, 10 MB, `model/gltf-binary`, `application/octet-stream`) và `car-media` (công khai đọc, 30 MB, `image/jpeg`, `image/webp`, `video/mp4`). Policy `storage.objects`: chỉ `private.is_staff()` được insert/update/delete. Đường dẫn `cars/{car_id}/…`.
- Ràng buộc giấy phép: `cars.model_license` chỉ nhận danh sách cho phép thương mại (`CC0-1.0`, `CC-BY-4.0`, `Sketchfab-Standard`, `Owned`); `check (glb_url is null or (model_license is not null and model_author is not null and model_source_url is not null))`. CSDL chặn điều cấm số 1.
- View `public.car_cards` (`security_invoker`), grant select cho anon/authenticated, RLS của `cars` vẫn áp dụng.
- `app_settings.display_currencies = ["USD","EUR"]` (bạn đã chốt 2026-12-20; admin đổi được sau).
- pgTAP: policy bucket với 5 vai trò, ràng buộc giấy phép, view ẩn xe chưa publish với anon.

**5.2. Admin**: `/admin/brands`, `/admin/models` (kèm tuỳ chọn cấu hình theo mẫu), `/admin/cars`, `/admin/cars/new`, `/admin/cars/[id]` chia các phần: thông tin chung, thông số, mô tả vi/en, ảnh và video, mô hình 3D + giấy phép, slot. Không có nút xoá xe (đơn hàng tham chiếu `restrict`); "ẩn" = `is_published = false`. Bật publish yêu cầu có ảnh đại diện và mô tả vi. Mọi thao tác ghi `audit_logs`. Thêm mục "Xe" vào menu admin cho staff.

**5.3. Upload**: Server Action `createUploadUrl({carId, kind, filename})` kiểm vai trò, phần mở rộng, sinh đường dẫn rồi trả signed upload URL. Trình duyệt `uploadToSignedUrl`. Sau đó Server Action `attachModel`/`attachMedia` tải tệp về bằng client admin, kiểm tra (GLB: `inspectGlb`; ảnh/video: magic bytes) rồi mới ghi URL vào CSDL; tệp hỏng bị xoá.

**5.4. `inspectGlb(bytes)`** (TS thuần, dùng chung cho máy chủ và script, không cần wasm): đọc header và chunk JSON của GLB 2.0; lỗi nếu > 10 MB, không có `KHR_draco_mesh_compression`/`EXT_meshopt_compression`, có camera hoặc `KHR_lights_punctual`, texture > 2048 px (đọc kích thước từ header PNG/JPEG/WebP trong chunk BIN), thiếu material `body_paint`; cảnh báo nếu thiếu `wheel_rim`/`interior_main`. Trả `{ ok, errors[], warnings[], stats }`.

**5.5. Script `npm run glb:optimize -- in.glb out.glb --map body_paint=<tên cũ> …`**: dùng `@gltf-transform/functions` (dedup, prune, resize 2048, texture WebP, **Meshopt**), đổi tên material theo `--map`, bỏ camera/đèn, rồi chạy `inspectGlb` và in báo cáo. Chọn Meshopt thay Draco vì bộ giải nén nằm sẵn trong three.js, không phải tải wasm từ CDN của Google (CSP ở GĐ4 đơn giản hơn). Có runbook `docs/runbooks/glb-pipeline.md`.

**5.6. `/cars`**: Server Component đọc `searchParams` (`q`, `brand` nhiều giá trị, `min`, `max` theo VND, `yearFrom`, `yearTo`, `body`, `fuel`, `condition`, `sort` ∈ `price_asc|price_desc|year_desc|year_asc|newest`, `page`), kiểm bằng Zod, sai thì bỏ qua tham số. 12 xe/trang. Bộ lọc là form GET thường (chạy khi chưa có JS, dùng được bằng bàn phím). Thẻ xe hiện ảnh, tên, năm, giá VND + quy đổi, nhãn trạng thái, nút yêu thích.

**5.7. `/cars/[slug]`**: ảnh đại diện là phần tử LCP (`priority`), giá, nhãn trạng thái (FR-12: `holding`/`reserved`/`sold` có dải trạng thái; `canDeposit` = `available` và đã publish), bảng thông số, thư viện ảnh (lightbox có điều khiển bàn phím), video `<video controls preload="none">`, panorama xem bằng trình xem 360° nhỏ tải lười (three.js, gói này GĐ3 cũng dùng), dòng ghi nguồn mô hình khi có GLB. Xe ẩn hoặc không tồn tại → trang 404.

**5.8. Tiền tệ**: `src/lib/money.ts` gồm `convertVnd(vnd, rate)`, `formatMoney(amount, currency, locale)` (Intl), có unit test, gồm làm tròn và VND không có số lẻ. Adapter `ExchangeRateSource` (`fetchRates(): Promise<{currency, ratePerVnd}[]>`), cài đặt đầu tiên là open.er-api.com (bạn đã chốt 2026-12-20; gói Open Access: không khoá, cập nhật mỗi ngày, bắt buộc link "Rates By Exchange Rate API" tới exchangerate-api.com trên trang có giá quy đổi). Route `POST /api/cron/exchange-rates` dùng `verifyCronSecret` như keepalive, ghi `exchange_rates`. Workflow `exchange-rates.yml` chạy mỗi ngày sau giờ cập nhật của nguồn và thất bại khi khác HTTP 200. Bộ chọn tiền tệ trên header lưu cookie `currency` (mặc định VND); giá quy đổi luôn kèm "tham khảo", thời điểm cập nhật và dòng ghi nguồn tỷ giá. Lấy tỷ giá lỗi thì dùng bản gần nhất; quá 72 giờ thì chỉ hiện VND.

**5.9. Yêu thích**: Server Action `toggleFavorite(carId)` dùng client theo phiên; khách chưa đăng nhập bấm thì chuyển tới `/login?next=…`. `/account/favorites` liệt kê bằng thẻ xe dùng chung.

**5.10. Truy cập (NFR-10)**: thêm `@axe-core/playwright` vào E2E, chạy trên `/cars`, `/cars/[slug]`, `/account/favorites`, `/admin/cars`, không được có vi phạm mức A/AA; tôn trọng `prefers-reduced-motion` cho lightbox và panorama.

**5.11. Kiểm thử**: unit (money, tham số lọc, `inspectGlb` với GLB mẫu tự sinh, `canDeposit`, adapter tỷ giá với fetch giả), pgTAP (mục 5.1), E2E (nhân viên tạo xe + upload GLB mẫu → xe hiện trên `/cars`; khách lọc, xem chi tiết, đổi tiền tệ; khách thêm/bỏ yêu thích; khách thường vào `/admin/cars` bị 404). Đo LCP bằng Lighthouse trên demo, ghi vào README như bảng G1.

**5.12. Dữ liệu xe ban đầu** (đề xuất, chờ xác nhận): giữ 5 xe hãng thật như seed hiện tại vì bản demo là portfolio và người xem nhận ra xe ngay. Bù lại rủi ro nhãn hiệu (SRS 9.3, R9): mọi trang công khai có dòng "Dữ liệu minh hoạ, không liên kết với các hãng xe" và xe vẫn mang nhãn dữ liệu mẫu; quyết định này được xem lại ở GĐ6 trước khi nhận tiền thật. Claude tìm trên Sketchfab các mô hình CC-BY-4.0 hoặc CC0 khớp 5 xe (ưu tiên ≤ 50 MB bản gốc, có material tách sơn/mâm/nội thất), gửi danh sách để chủ dự án duyệt; người chủ dự án tự tải về (cần tài khoản Sketchfab). Xe nào không có mô hình đạt giấy phép thì đổi sang mẫu xe khác cùng hãng có mô hình đạt. Giấy phép CC-BY của tác giả mô hình không thay cho quyền nhãn hiệu của hãng: ghi rõ điều này trong runbook.

## 6. Quyết định của Claude sau vòng đọc của người dựng (bạn kiểm lại khi đọc)

1. **Cổng G2 và mô hình thật**: E2E dùng một GLB nhỏ tự sinh trong repo nên CI không phụ thuộc mô hình tải về. Riêng cổng G2 trên demo cần ít nhất một xe có mô hình thật đã chuẩn hoá và ghi giấy phép; đây là việc của chủ dự án (tải từ Sketchfab) và chỉ chặn bước nghiệm thu cuối, không chặn các task viết mã.
2. **Ảnh xe**: ảnh cũng phải có giấy phép như mô hình. Thêm cột `car_media.credit text`, `car_media.license text`, `car_media.source_url text`; ảnh có `credit` thì hiện dòng ghi nguồn dưới ảnh. Nguồn ảnh cho 5 xe mẫu: Wikimedia Commons (CC-BY/CC-BY-SA/CC0), Claude tìm cùng lúc với mô hình. Xe chưa có ảnh hiện ảnh giữ chỗ (SVG trong repo), nên seed vẫn publish được; quy tắc "publish cần ảnh" chỉ áp cho thao tác publish trong admin.
3. **Panorama**: không thu nhỏ về 1920 px. Nhận ảnh equirectangular JPEG/WebP tỉ lệ 2:1, tối đa 8192×4096 và 10 MB; máy chủ kiểm tỉ lệ và kích thước bằng header ảnh. Ảnh thường tối đa 5 MB, video 30 MB; giới hạn theo loại kiểm ở Server Action, bucket `car-media` để trần 30 MB.
4. **Ảnh đại diện**: khi tải ảnh bìa, trình duyệt sinh 2 bản `…-1920.webp` và `…-640.webp`. `cars.thumbnail_url` giữ bản 640 (thẻ xe), bản 1920 là dòng `car_media` có `sort_order = 0` (ảnh LCP của trang chi tiết). Publish yêu cầu có `thumbnail_url` và ít nhất một ảnh.
5. **Phân quyền admin**: staff quản lý được hãng, mẫu xe, tuỳ chọn và xe (đúng bảng phân quyền SRS 2.2). Chưa làm giao diện sửa `display_currencies` (admin sửa bằng SQL); bộ lọc giá luôn nhập theo VND, có ghi chú đơn vị.

## 7. Còn để người làm tự quyết

Tên component, bố cục chi tiết của form admin, thư viện lightbox (ưu tiên tự viết hoặc component shadcn), cách chia nhỏ Server Action, nội dung chuỗi dịch.
