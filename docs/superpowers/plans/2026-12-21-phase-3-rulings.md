# Giai đoạn 3: quyết định và việc hoãn trong lúc làm

Plan: `docs/superpowers/plans/2026-12-21-phase-3-sanh-3d.md`

## Quyết định Claude tự đưa ra

| Task | Quyết định | Lý do | Nếu sai thì mất gì |
| --- | --- | --- | --- |
| Trước khi làm | `maxDistance` của camera = max(25, khoảng cách toàn cảnh + 2) | Spec ghi 3–25 m nhưng tư thế toàn cảnh phải tới được | Khách lùi xa hơn spec một chút |
| 1 | `saveSlot` làm mới cache trước khi ghi audit | Các action cùng nhóm đều làm vậy | Không đáng kể |
| 3 → 6 | Ba lỗi nhỏ của bộ tải GLB sửa ở Task 6 | Task 6 là nơi dùng đầu tiên | Diff Task 6 lớn hơn một chút |
| 4 | "Sảnh trống" kiểm bằng unit test thay cho E2E | Truy vấn sảnh có cache nên E2E không thể xoá slot rồi thấy ngay | Trạng thái trống chưa được kiểm đầu cuối |
| 4 | E2E đọc nội dung các chunk ban đầu để chắc chắn không có three.js | Tìm chữ `@react-three` trong HTML không chứng minh được gì | E2E chậm hơn một chút |
| 5 | Xe kề tính theo `slot.x`; khoảng cách 3D; xe khách chọn luôn được tải | Plan không nói rõ | Sửa nhỏ trong `planLoads` |
| 5 | Xe tự tải chỉ khởi động khi còn chỗ trong ngân sách | Quy tắc gốc gây tải rồi bỏ lặp đi lặp lại | Ít xe được tải sẵn hơn |
| 5 | Lỗi kiểu ở `e2e/lobby.spec.ts` sửa cùng vòng, commit riêng | Sửa một dòng | Không đáng kể |
| 7 → 8 | Hai lỗi nhỏ về vuốt và dải nút sửa ở Task 8 | Người dùng thấy được, sửa rẻ | Diff Task 8 lớn hơn một chút |
| 9 | Đổi tiền tệ hoặc bấm tim khi bảng đang mở vẫn giữ sảnh | Quyết định 12 của spec | Thêm `hall-url.ts`, phụ thuộc nội bộ của Next |
| 10 | Giữ cờ thử nghiệm `?adapt=force-decline` trên production | Không lưu lại, chỉ ảnh hưởng người mở đúng link đó | Một link cố ý có thể đưa khách sang 2D trong lượt đó |
| Review cuối | Sửa thêm `role="list"`, các lỗi nhỏ còn lại hoãn | Một thuộc tính | Không đáng kể |

## Rủi ro cần nhớ khi nâng cấp Next

`src/components/lobby/hall-url.ts` bọc `history.pushState`/`replaceState` và dựa vào khoá nội bộ `__NA` của Next 16.5.1. Khi nâng cấp Next, chạy các E2E về lịch sử trong `e2e/lobby.spec.ts` trước. Phương án thay thế nếu hỏng: intercepting route `@panel/(.)cars/[slug]`.

## Việc hoãn

- Phím ← → ở sảnh chưa đọc tên xe cho trình đọc màn hình.
- Sau khi bấm logo lúc bảng đang mở, lần Back đầu tiên vẫn ở sảnh.
- "Xem chi tiết" thay mục lịch sử của xe, nên Back từ trang chi tiết về sảnh với bảng đóng.
- Nếu gói 3D tải hỏng sau khi đã đóng hộp thoại, lần mở kế tiếp báo lỗi ngay; lần sau nữa chạy lại bình thường.
- Nhãn cố định ở đáy (màn hẹp hoặc mức `low`) chưa có E2E và có thể chồng lên danh sách xe.
- Chưa có E2E cho vuốt, phóng to/thu nhỏ, và lỗi khởi tạo WebGL.
- Ngưỡng FPS mới thử trên trình duyệt giả lập; cần đo trên máy thật ở Task 13.
- SQL slot trong runbook không báo gì nếu xe demo thiếu dòng slot (cập nhật 0 dòng).
- Ảnh đại diện hỏng được thay bằng tấm xám nhưng không ghi log.
