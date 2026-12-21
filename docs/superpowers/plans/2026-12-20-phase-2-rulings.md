# Giai đoạn 2 – Các quyết định khi thực hiện và việc để sau

Ghi lại mọi chỗ làm khác kế hoạch [`2026-12-20-phase-2-danh-muc-xe.md`](2026-12-20-phase-2-danh-muc-xe.md), lý do, và cái giá nếu quyết định sai. Theo thứ tự thực hiện.

## Quyết định

| # | Task | Quyết định | Lý do | Nếu sai thì |
| --- | --- | --- | --- | --- |
| 1 | 14 | Trình duyệt truyền `contentType` rõ ràng khi gọi `uploadToSignedUrl` | `File.type` của .glb thường rỗng, bucket sẽ từ chối | Upload lỗi, E2E bắt được |
| 2 | 10 | `inspect.ts`, `sniff.ts`, `image-size.ts` import nhau bằng đường dẫn `.ts`, bật `allowImportingTsExtensions` | Script Node 24 của Task 11 import thẳng | Một dòng tsconfig |
| 3 | 12 | Tạo `src/lib/auth/require-staff.ts` dù danh sách file không ghi | Phần Interfaces đã nêu đường dẫn | Không ảnh hưởng |
| 4 | 6–9 | Kiểm tay, ghi lại trong báo cáo; E2E dồn về Task 15 | Task giao diện | Lỗi giao diện lộ muộn |
| 5 | 16 | Claude chỉ làm bước 1 (danh sách); tải model và deploy cần bạn | Môi trường dùng chung | G2 chờ bạn |
| 6 | 4 | `RateCredit` chỉ hiện một lần ở chân trang; Task 7 không lặp lại | Chân trang có trên mọi trang có giá quy đổi | Thêm lại một dòng |
| 7 | 4 | Ẩn dòng ≈ khi tỷ giá cũ | Không hiện số sai | Không ảnh hưởng |
| 8 | 6 | Hãng không tồn tại trong URL cho danh sách rỗng (200), không bỏ qua bộ lọc | Bộ lọc hợp lệ, không lỗi | Sửa một dòng |
| 9 | 7 | Xe ẩn dùng 404 "mềm" (200 + noindex) | Theo quyết định 38 của GĐ1 với `cacheComponents` | Chỉ ảnh hưởng SEO, không lộ dữ liệu |
| 10 | 7 | Nhãn `reserved` giữ "Đã đặt cọc"; "Đã giữ chỗ" là nhãn `holding` | Kế hoạch ghi nhầm | Đổi chữ |
| 11 | 7 | Bọc `LocaleSwitcher` trong Suspense ở header | Không thì `next build` lỗi ở `/cars/[slug]` | Không ảnh hưởng |
| 12 | 8 | Chứng minh `three` tải trễ bằng kiểm tay chunk, vì `check:bundle` chỉ quét bí mật | Chưa có kiểm tự động | `three` lọt vào JS ban đầu mà không ai thấy |
| 13 | 9 | `FavoriteButton` thêm prop `name`, thêm `AccountNav`, giới hạn 100 xe yêu thích | Tên truy cập riêng cho từng nút; layout chưa có menu | Sửa giao diện nhỏ |
| 14 | 9 | `toggleFavorite` thêm lỗi `failed`, gửi ý định add/remove thay vì đảo trạng thái, `getFavoriteIds` trả rỗng khi lỗi | Action không ném lỗi; trang cũ vẫn làm đúng điều nút ghi | Đổi một kiểu |
| 15 | 11 | `dedup` không gộp material | Gộp material giống nhau làm mất tên `body_paint`/`wheel_rim`/`interior_main` | File lớn hơn chút |
| 16 | 12 | Migration mới `config_option_defaults` (index unique một phần + hàm `save_config_option`) | supabase-js không chạy transaction nhiều lệnh | Không ảnh hưởng |
| 17 | 14 | Thêm lỗi `failed` vào `UploadError` | Giống các action khác | Không ảnh hưởng |
| 18 | 14 | Phải sửa được credit/giấy phép ảnh sau khi upload (làm ở đợt sửa cuối) | Sai chính tả ghi công không nên bắt upload lại | Xoá và upload lại |
| 19 | 15 | Không mở PR trong Task 15; CI chạy khi bạn mở PR | Chỉ mở PR khi bạn yêu cầu | Lỗi riêng của CI lộ muộn |
| 20 | Review cuối | Cảnh báo "Date.now() while prerendering" không chặn merge | Có từ GĐ1, chỉ ở dev | Theo dõi sau |
| 21 | 16 | Đổi seed: Ferrari 296 GTB → Roma 2020, McLaren 750S Spider → 720S Spider 2019 (bạn đã đồng ý) | Khớp model 3D CC-BY có sẵn | Đổi lại seed |

## Đợt sửa sau review toàn nhánh (đã làm)

Sửa được credit/giấy phép/nguồn/alt sau upload; từ chối đường dẫn đã dùng; bỏ policy UPDATE của staff trên Storage (migration `20261220103434`); `inspectGlb` từ chối tài nguyên ngoài, data URI và texture không đọc được; `?page` vượt cuối ở `/admin/cars`; vòng đời ảnh bìa (xoá bản 640); một hằng danh sách ngoại tệ; đường dẫn dựng từ `car.id` chữ thường; không cho xoá mô tả tiếng Việt của xe đã hiện.

## Việc để sau

Từ review toàn nhánh (chi tiết trong lịch sử review):

- `*` vẫn là ký tự đại diện trong ô tìm kiếm.
- RLS cho khách thêm xe ẩn vào yêu thích nếu gọi API trực tiếp (action đã chặn).
- Audit lỗi sau khi đã lưu vẫn báo "failed".
- Đổi thứ tự ảnh và thay ảnh bìa không nằm trong một transaction; tệp mồ côi khi bỏ dở upload; không có unique index `car_media(car_id, url)` nên hai lần attach đồng thời có thể trùng.
- Giấy phép ảnh chưa bắt buộc; thư viện ảnh chưa hiện `source_url`.
- Chưa có cách gỡ model khỏi xe.
- Điều kiện "có ảnh bìa" chỉ kiểm lúc bấm Hiện; `moveMedia` có thể đẩy ảnh khác lên trên ảnh bìa.
- Staff vẫn ghi được `glb_url`, `thumbnail_url` tuỳ ý qua PostgREST.
- Tệp của xe đã ẩn vẫn tải được vì bucket công khai.
- Vệ sinh tỷ giá: so sánh chuỗi `fetched_at`, lỗi bị nuốt, cron không ghi log khi 502/503.
- Select tiền tệ và ngôn ngữ đổi ngay khi bấm phím mũi tên (WCAG 3.2.2).
- Axe chưa thấy gallery, lightbox, panorama vì seed không có ảnh.
- Trang chi tiết xe nằm trong cache công khai (`getPublicCarDetail`, tối đa khoảng 1 phút): khi làm đặt cọc, mọi chỗ đổi `cars.status` (trigger `sync_car_status`, webhook, cron hết hạn) phải gọi `revalidateTag(carIdTag(id), { expire: 0 })`, hoặc chuyển trạng thái và nút đặt cọc vào một vùng động trong `<Suspense>`; việc kiểm tra đặt cọc phía server vẫn là nguồn quyết định.
- Các lỗ test nhỏ khác từ review từng task.
