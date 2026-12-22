# Phòng trải nghiệm xe 3D: thiết kế

Duyệt ngày 2026-12-22. Bản đầy đủ cho người đọc: https://claude.ai/artifact/FKvb8RoRmKyp9bVEGmBdgU

## Mục tiêu

Mỗi xe có một phòng 3D riêng để đổi màu, bật đèn, mở cửa, đổi phong cảnh và ngồi vào trong. Sảnh nhiều xe giữ nguyên và là lối vào.

## Cách làm đã chọn

- **Phòng riêng cho từng xe (chọn):** chỉ một xe trên màn hình nên đủ sức cho phong cảnh, đèn, nội thất.
- Đặt mọi nút trong sảnh: dễ giật vì năm xe cùng lúc.
- Làm lại sảnh theo kiểu mỗi lần một xe: bỏ mất sảnh vừa làm.

## Năm đợt, mỗi đợt một PR

1. Phòng riêng, màu sơn, mâm, nội thất, giá tổng, góc nhìn sẵn, tự quay.
2. Đèn và cửa.
3. Phong cảnh (HDRI CC0 tự lưu, tối đa 1,5 MB mỗi cảnh, tải khi chọn).
4. Ngồi vào trong (Solvane, Talvik).
5. Màn mở đầu, chụp ảnh, chia sẻ cấu hình qua đường dẫn.

## Quy tắc chung

- Web tự nhận ra xe có gì qua tên trong GLB (đợt 1: vật liệu `body_paint`, `wheel_rim`, `interior_main`). Thiếu phần nào thì ẩn nút phần đó.
- Kestralis, Orvenne, Merovic không có nội thất: giữ xe, ẩn nút Cửa và Nội thất.
- three.js không nằm trong gói tải đầu của trang nào. Không gọi CDN lúc chạy.
- Từ 30 FPS trên đồ hoạ tích hợp; mọi nút dùng được bằng bàn phím; tôn trọng giảm chuyển động.
- Âm thanh, cắt đôi xe, khối đất sét, màu kính, màu kẹp phanh: chưa làm.
- Lưu cấu hình vào tài khoản (FR-32) vẫn ở giai đoạn 5.

## Đợt 1

- Đường dẫn `/cars/<slug>/3d`. Nút "Trải nghiệm 3D" ở trang chi tiết (thay hộp thoại "Xem 3D") và ở bảng thông tin trong sảnh. Hộp thoại cũ chỉ còn dùng để xem trước ở trang quản trị.
- Tùy chọn lấy từ `config_options` của mẫu xe. Mở phòng thì chọn sẵn tùy chọn mặc định. Tùy chọn không có `value_hex` giữ màu gốc của GLB.
- Giá tổng = `cars.price` + tổng `price_delta` của các tùy chọn đang chọn, chỉ tính nhóm có trên mô hình (FR-31).
- Năm góc nhìn: nghiêng, trước, bên, sau, trên. Khoảng cách tính theo kích thước xe và tỉ lệ khung, để xe luôn lọt khung trên điện thoại dọc.
- Tự quay mặc định tắt, dừng khi khách kéo xe. Giảm chuyển động thì đổi góc nhìn ngay, không bay.
- Mô hình hoặc gói 3D tải hỏng: báo lỗi và có nút thử lại. Máy không có WebGL 2: báo và dẫn về trang chi tiết.

## Phát hiện khi làm đợt 1

- Mâm của Solvane và Talvik gần như không đổi màu: `wheel_rim` đang gán cho phần khuất bên trong. Phần nhìn thấy là `Rim1` (Solvane) và `metal_dark_2` trên các nút `wheel_cover` (Talvik; vật liệu này còn dùng ở chỗ khác nên phải tách riêng). Sửa trong `scripts/glb/concept-cars.mjs` cùng lúc với đèn và cửa, để chỉ phải tải GLB lên demo một lần.
- `ContactShadows` của drei chỉ có bóng khi đặt ở y ≤ 0 (xem `SHADOW_Y`). Bóng trên bục trong sảnh nằm cao hơn mức đó nên hiện không thấy.

## Đợt 2

- Quy ước tên trong GLB: `docs/runbooks/glb-pipeline.md`, mục "Tên trong GLB". Mâm của Solvane và Talvik đã gán lại.
- Đèn mặc định tắt. Quầng sáng là điểm sáng cộng dồn, không dùng hậu kỳ (bloom), để máy yếu vẫn chạy được.
- Cửa mở trong 1,3 giây, bấm lại giữa chừng thì quay về từ chỗ đang mở. Khung hình tự lùi ra cho vừa cánh cửa nếu khách đang ở một góc nhìn sẵn.
- Phòng dùng sàn mờ ở mọi mức chất lượng: sàn phản chiếu gần như không thấy mà phải vẽ cảnh thêm một lần và có vệt sọc.

## Đợt 3

- Bốn cảnh: studio tối (mặc định), studio sáng, bãi đỗ đêm, đường hoàng hôn. Hai cảnh sau là ảnh thật, xem `docs/runbooks/content-licensing.md`.
- Mỗi cảnh ảnh thật có hai tệp: HDR 512 × 256 để chiếu sáng và phản chiếu lên xe, WebP 4096 × 2048 làm khung cảnh và mặt đất. Tổng tối đa 1,5 MB, chỉ tải khi khách chọn.
- Trong lúc tải vẫn hiện cảnh cũ. Tải hỏng thì báo và giữ cảnh cũ.
- Chữ trên cảnh đổi trắng hoặc đen theo cảnh, có lớp nền mờ để đọc được khi đè lên xe.
- Góc Nghiêng hạ từ 12° xuống 8° để thấy đường chân trời.

## Đợt 4

- Nút "Ngồi trong xe" đưa khách vào ghế lái; ở trong xe thì các nút góc nhìn đổi thành Ghế lái, Ghế khách, và nút Tự quay ẩn đi. Bấm lại nút đó để ra ngoài, về góc Nghiêng.
- Nhìn quanh 360° bằng cách kéo, hoặc phím mũi tên trái, phải (mỗi lần 15°).
- Vào, ra và đổi ghế bằng một nhịp tối 0,2 giây, không bay xuyên thân xe. Giảm chuyển động thì chuyển ngay.
- Trong xe dùng góc ống kính rộng hơn (60°, tới 85° trên điện thoại dọc) và tăng sáng 1,6 lần, vì nội thất tối. Ảnh phong cảnh bên ngoài không bị tăng sáng theo.
- Đèn, cửa, phong cảnh, màu vẫn dùng được khi đang ngồi.
- Huy hiệu trên vô lăng Talvik là hình trơn, không giống logo hãng thật, nên giữ nguyên.

## Đợt 5

- **Đường dẫn:** thanh địa chỉ luôn chứa cấu hình đang xem (`paint`, `wheel`, `interior`, `scene`, `lights`, `doors`, `view`, `seat`), chỉ ghi phần khác mặc định. Giá trị sai hoặc tùy chọn đã bị gỡ thì về mặc định. Góc máy tự kéo không được lưu, mở ra là góc Nghiêng. Nút Chia sẻ mở bảng chia sẻ trên điện thoại, chép đường dẫn trên máy tính.
- **Chụp ảnh:** vẽ lại cảnh ở cạnh dài 2560 px, không có nút, có tên xe ở góc, lưu JPEG. Ảnh không gửi lên máy chủ.
- **Màn mở đầu:** phòng tối, đèn xe sáng, rồi đèn phòng sáng, dài 3,1 giây. Bấm hoặc gõ phím bất kỳ là bỏ qua. Mỗi xe phát một lần cho tới khi tải lại trang. Không phát khi máy đặt giảm chuyển động hoặc khi mở đường dẫn có cấu hình.
