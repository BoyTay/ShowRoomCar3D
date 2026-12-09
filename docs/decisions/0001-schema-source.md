# 0001 – Nguồn của schema CSDL

Ngày: 2026-12-09 · Trạng thái: đã chốt

## Bối cảnh

SRS mục 6 nói CSDL gồm "17 bảng đã có trong `schema.sql`" và một seed 5 xe. Khi bắt đầu Giai đoạn 1, cả hai tệp đều không có trong repo `ShowRoomCar3D` lẫn thư mục dự án dùng chung; lịch sử git chỉ có một commit chứa SRS.

## Quyết định

Thiết kế lại toàn bộ 22 bảng (17 bảng gốc + 5 bảng mới ở SRS 6.3) từ SRS mục 6.1–6.4. Bảng "Thiết kế dữ liệu" và "Ma trận RLS" trong `docs/superpowers/plans/2026-12-09-phase-1-nen-mong.md` là nguồn sự thật. Migration chia theo miền dữ liệu (base → accounts → catalog → customer_data → orders_payments → chat_rates_audit → avatars_bucket) thay vì "migration 1 = schema.sql".

## Hệ quả

- Nếu `schema.sql` gốc được tìm thấy sau này, đối chiếu cột với migration hiện có và ghi khác biệt vào một quyết định mới; không thay migration đã chạy trên project thật, chỉ thêm migration mới.
- Seed 5 xe là dữ liệu mẫu đánh dấu rõ, chốt danh sách xe thật trước Giai đoạn 2.
