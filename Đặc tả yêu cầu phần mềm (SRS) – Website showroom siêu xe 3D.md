# Đặc tả yêu cầu phần mềm (SRS) – Website showroom siêu xe 3D

Dec 8, 2026 · @BoyTay

## 1. Giới thiệu

Tài liệu này đặc tả website showroom siêu xe 3D: người dùng đi dạo trong sảnh trưng bày ba chiều, bấm vào xe để xem chi tiết, tùy chỉnh cấu hình, đặt cọc, đặt lịch lái thử và trao đổi với nhân viên hoặc chatbot. Dự án do một cá nhân phát triển, triển khai thật, với ngân sách hạ tầng 0 đồng.

### 1.1. Mục tiêu

- Cho khách xem xe bằng mô hình 3D tương tác thay vì danh sách ảnh tĩnh.
- Cho phép chuyển từ xem xe sang đặt cọc trong cùng một luồng, không rời website.
- Hỗ trợ nhân viên tư vấn xử lý đơn, lịch hẹn và trao đổi với khách.
- Chạy ổn định trên hạ tầng miễn phí và có đường nâng cấp khi lượng truy cập tăng.

### 1.2. Phạm vi

| Trong phạm vi | Ngoài phạm vi (giai đoạn này) |
| --- | --- |
| Sảnh 3D, trang chi tiết xe, tìm kiếm và lọc | Ứng dụng di động riêng (chỉ có giao diện web đáp ứng) |
| Tài khoản, yêu thích, cấu hình xe tùy chọn | Thanh toán toàn bộ giá xe trực tuyến (chỉ thu tiền cọc) |
| Đặt cọc qua cổng thanh toán thật, theo dõi đơn | Đấu giá xe, thu cũ đổi mới |
| Đặt lịch lái thử | Hệ thống quản lý kho và hợp đồng pháp lý đầy đủ |
| Chat trực tiếp với nhân viên và chatbot tư vấn | Trải nghiệm thực tế ảo (VR/AR) |
| Song ngữ Việt/Anh, quy đổi tiền tệ theo tỷ giá |  |
| Trang quản trị cho nhân viên và admin |  |

### 1.3. Ràng buộc và giả định

| Hạng mục | Nội dung |
| --- | --- |
| Hình thức | Dự án cá nhân, một người phát triển, triển khai thật |
| Ngân sách | 0 đồng cho hạ tầng; chấp nhận giới hạn của các gói miễn phí |
| Thiết bị ưu tiên | Máy tính; điện thoại có bản rút gọn (ít xe, mô hình nhẹ) |
| Kiến trúc | Next.js gọi thẳng Supabase (PostgreSQL, Auth, Storage, Realtime); việc nhạy cảm đặt ở Route Handler/Edge Function |
| Mô hình 3D | Tải sẵn từ Sketchfab và các nguồn tương tự, định dạng GLB |
| Ngôn ngữ và tiền tệ | Tiếng Việt và tiếng Anh, giá gốc VND, quy đổi sang ngoại tệ theo tỷ giá cập nhật |
| Thanh toán | Tích hợp cổng thanh toán thật, chỉ thu tiền cọc |
| Giao tiếp | Chat thời gian thực với nhân viên và chatbot tích hợp |

Ba ràng buộc xung đột với nhau và được xử lý riêng ở mục 9, 10 và 13: thanh toán thật cần tư cách kinh doanh, thương mại cần gói hosting cho phép mục đích thương mại, và chatbot dùng mô hình AI có hạn mức miễn phí thấp.

### 1.4. Thuật ngữ

| Thuật ngữ | Giải thích |
| --- | --- |
| SRS | Software Requirements Specification, tài liệu đặc tả yêu cầu phần mềm |
| GLB | Định dạng nhị phân của glTF, chứa mô hình 3D kèm texture trong một tệp |
| R3F | React Three Fiber, thư viện dựng cảnh Three.js dưới dạng component React |
| RLS | Row Level Security, chính sách phân quyền theo từng dòng dữ liệu của PostgreSQL |
| Merchant | Đơn vị chấp nhận thanh toán đã ký hợp đồng với cổng thanh toán |
| IPN/Webhook | Thông báo từ cổng thanh toán gửi về máy chủ để xác nhận giao dịch |
| LOD | Level of Detail, các bản mô hình có độ chi tiết giảm dần theo khoảng cách |
| Cọc | Khoản đặt trước để giữ xe, thường là một phần nhỏ của giá xe |

## 2. Mô tả tổng quan

Hệ thống có bốn nhóm người dùng, quyền tăng dần từ khách vãng lai đến quản trị viên, và một luồng chính đi từ xem xe đến đặt cọc.

### 2.1. Nhóm người dùng

| Nhóm | Mô tả | Mục tiêu chính |
| --- | --- | --- |
| Khách vãng lai | Chưa đăng nhập | Xem sảnh 3D, xem thông tin xe, hỏi chatbot |
| Khách hàng | Đã đăng ký tài khoản | Lưu yêu thích, tùy chỉnh cấu hình, đặt cọc, đặt lịch lái thử, chat với nhân viên |
| Nhân viên tư vấn | Tài khoản do admin cấp quyền | Quản lý xe, xử lý đơn và lịch hẹn, trả lời chat |
| Quản trị viên | Chủ hệ thống | Toàn quyền, phân quyền người dùng, xem nhật ký và thống kê |

### 2.2. Bảng phân quyền

| Chức năng | Khách vãng lai | Khách hàng | Nhân viên | Quản trị viên |
| --- | --- | --- | --- | --- |
| Xem sảnh 3D, chi tiết xe, tìm kiếm, đổi ngôn ngữ và tiền tệ | Có | Có | Có | Có |
| Hỏi chatbot | Có | Có | Có | Có |
| Yêu thích, lưu cấu hình xe | Không | Có | Có | Có |
| Đặt cọc, theo dõi đơn của mình | Không | Có | Không | Không |
| Đặt lịch lái thử | Không | Có | Không | Không |
| Chat với nhân viên | Không | Có | Có | Có |
| Xử lý đơn, xác nhận lịch, trả lời yêu cầu | Không | Không | Có | Có |
| Thêm, sửa, ẩn xe, tải mô hình 3D và ảnh | Không | Không | Có | Có |
| Quản lý người dùng và phân quyền | Không | Không | Không | Có |
| Xem nhật ký hệ thống và thống kê | Không | Không | Không | Có |

### 2.3. Luồng nghiệp vụ chính

1. Khách vào sảnh 3D, xem các xe đang trưng bày.
2. Khách bấm vào một xe, camera di chuyển tới xe và hiện bảng thông tin.
3. Khách đổi màu sơn, mâm, nội thất và xem giá cập nhật theo tùy chọn.
4. Khách đăng nhập hoặc đăng ký tài khoản.
5. Khách tạo đơn đặt cọc, hệ thống chuyển sang cổng thanh toán.
6. Cổng thanh toán báo kết quả về máy chủ; đơn chuyển sang trạng thái đã cọc và xe chuyển sang trạng thái đã giữ chỗ.
7. Nhân viên liên hệ khách qua chat hoặc điện thoại, xác nhận hợp đồng và bàn giao ngoài hệ thống.

### 2.4. Môi trường sử dụng

Trình duyệt bản mới của Chrome, Edge, Firefox, Safari có hỗ trợ WebGL 2. Màn hình máy tính là ưu tiên thiết kế; điện thoại dùng bản rút gọn.

## 3. Yêu cầu chức năng

Có 10 module, 49 yêu cầu. Mức ưu tiên: **M** là bắt buộc cho bản phát hành đầu, **S** là nên có, **C** là có thể làm sau.

### 3.1. Sảnh 3D

| Mã | Yêu cầu | Ưu tiên |
| --- | --- | --- |
| FR-01 | Dựng sảnh 3D với các xe đặt theo toạ độ lưu trong CSDL; tải từng xe theo nhu cầu, không tải hết một lúc | M |
| FR-02 | Điều khiển camera: xoay, phóng to thu nhỏ, di chuyển giữa các xe bằng chuột và bàn phím | M |
| FR-03 | Rê chuột lên xe thì xe sáng lên và hiện nhãn hãng, mẫu, giá | M |
| FR-04 | Bấm vào xe thì camera bay tới xe, mở bảng thông tin và đổi URL thành trang của xe đó | M |
| FR-05 | Màn hình tải có tiến độ; nếu thiết bị không hỗ trợ WebGL hoặc quá yếu thì tự chuyển sang chế độ lưới 2D | M |
| FR-06 | Nút chuyển qua lại giữa chế độ sảnh 3D và chế độ lưới 2D | S |
| FR-07 | Chế độ tự động quay quanh xe và xem nội thất 360° | S |
| FR-08 | Âm thanh động cơ khi bấm nút khởi động, có nút tắt tiếng | C |

### 3.2. Chi tiết xe và tìm kiếm

| Mã | Yêu cầu | Ưu tiên |
| --- | --- | --- |
| FR-10 | Trang chi tiết: giá, thông số kỹ thuật, tình trạng, thư viện ảnh và video, ảnh panorama | M |
| FR-11 | Tìm theo tên; lọc theo hãng, khoảng giá, năm, loại thân xe, nhiên liệu, tình trạng; sắp xếp theo giá hoặc năm | M |
| FR-12 | Xe đã giữ chỗ hoặc đã bán hiện nhãn trạng thái và không cho đặt cọc | M |
| FR-13 | So sánh 2 đến 3 xe cạnh nhau theo thông số | S |
| FR-14 | Mỗi xe có URL riêng, có tiêu đề, mô tả và ảnh xem trước khi chia sẻ (SEO, Open Graph) | S |

### 3.3. Tài khoản

| Mã | Yêu cầu | Ưu tiên |
| --- | --- | --- |
| FR-20 | Đăng ký, đăng nhập bằng email và mật khẩu hoặc tài khoản Google; xác minh email | M |
| FR-21 | Quên và đặt lại mật khẩu qua email | M |
| FR-22 | Xem và sửa hồ sơ (họ tên, số điện thoại, ảnh đại diện), đổi mật khẩu | M |
| FR-23 | Thêm, bỏ xe khỏi danh sách yêu thích | M |
| FR-24 | Yêu cầu xoá tài khoản và dữ liệu cá nhân | S |

### 3.4. Cấu hình xe

| Mã | Yêu cầu | Ưu tiên |
| --- | --- | --- |
| FR-30 | Đổi màu sơn, mâm, nội thất ngay trên mô hình 3D | S |
| FR-31 | Giá tổng tự cộng theo các tuỳ chọn đã chọn | S |
| FR-32 | Lưu cấu hình (cần đăng nhập) và dùng cấu hình đó khi tạo đơn | S |
| FR-33 | Chia sẻ cấu hình qua đường dẫn | C |

### 3.5. Đặt cọc và thanh toán

| Mã | Yêu cầu | Ưu tiên |
| --- | --- | --- |
| FR-40 | Tạo đơn đặt cọc cho xe còn trống, kèm cấu hình nếu có; tỷ lệ cọc do admin đặt (đề xuất mặc định 5% giá xe, cần chốt ở mục 13) | M |
| FR-41 | Giữ chỗ xe trong lúc thanh toán; quá thời hạn (đề xuất 15 phút) thì tự huỷ đơn và nhả xe | M |
| FR-42 | Chuyển khách sang cổng thanh toán, nhận kết quả qua webhook, kiểm tra chữ ký trước khi ghi nhận | M |
| FR-43 | Khi thanh toán thành công: đơn chuyển sang đã cọc, xe chuyển sang đã giữ chỗ, gửi email xác nhận | M |
| FR-44 | Một xe chỉ có tối đa một đơn đang xử lý; ràng buộc này do CSDL bảo đảm | M |
| FR-45 | Khách xem được đơn và lịch sử thanh toán của mình | M |
| FR-46 | Nhân viên huỷ đơn và hoàn cọc theo chính sách; ghi lại trong nhật ký | S |

**Luồng chính của FR-40 đến FR-43:** khách bấm đặt cọc, máy chủ kiểm tra xe còn trống và tạo đơn, khách thanh toán tại cổng, cổng gửi webhook về máy chủ, máy chủ xác minh chữ ký và số tiền rồi cập nhật đơn.

**Ngoại lệ:** khách đóng trang giữa chừng thì đơn vẫn chờ webhook; thanh toán thất bại hoặc hết hạn thì đơn bị huỷ và xe trở lại trạng thái còn trống; webhook đến hai lần thì chỉ xử lý một lần (xử lý lặp an toàn).

### 3.6. Lái thử và liên hệ

| Mã | Yêu cầu | Ưu tiên |
| --- | --- | --- |
| FR-50 | Khách chọn ngày giờ lái thử; không cho trùng lịch trên cùng một xe | M |
| FR-51 | Nhân viên xác nhận, từ chối hoặc đổi lịch; khách nhận thông báo | M |
| FR-52 | Khách vãng lai gửi biểu mẫu hỏi thông tin về một xe | S |

### 3.7. Chat và chatbot

| Mã | Yêu cầu | Ưu tiên |
| --- | --- | --- |
| FR-60 | Chat thời gian thực giữa khách đã đăng nhập và nhân viên; lưu lịch sử, hiện trạng thái đã đọc | S |
| FR-61 | Chatbot trả lời về xe trong kho, thông số, quy trình đặt cọc và lái thử bằng tiếng Việt và tiếng Anh, dựa trên dữ liệu thật trong CSDL | S |
| FR-62 | Chatbot chuyển cuộc trò chuyện cho nhân viên khi không trả lời được hoặc khi khách yêu cầu | S |
| FR-63 | Giới hạn tần suất và độ dài tin nhắn để chống spam và chặn chi phí vượt hạn mức | M |
| FR-64 | Chatbot không tự cam kết giá, ưu đãi hay tình trạng xe ngoài dữ liệu hệ thống | S |

### 3.8. Đa ngôn ngữ và tiền tệ

| Mã | Yêu cầu | Ưu tiên |
| --- | --- | --- |
| FR-70 | Chuyển tiếng Việt và tiếng Anh cho giao diện và nội dung xe (mô tả có hai bản) | M |
| FR-71 | Nhớ lựa chọn ngôn ngữ; mặc định theo trình duyệt | S |
| FR-72 | Giá gốc tính bằng VND; hiển thị quy đổi sang ngoại tệ theo tỷ giá cập nhật hằng ngày, ghi rõ là giá trị tham khảo | M |
| FR-73 | Đơn hàng và thanh toán luôn tính bằng VND, không tính theo ngoại tệ | M |

### 3.9. Thông báo

| Mã | Yêu cầu | Ưu tiên |
| --- | --- | --- |
| FR-80 | Thông báo trong ứng dụng theo thời gian thực và email cho các sự kiện: đã cọc, lịch lái thử được xác nhận, có tin nhắn mới | S |

### 3.10. Quản trị

| Mã | Yêu cầu | Ưu tiên |
| --- | --- | --- |
| FR-90 | Thêm, sửa, ẩn xe; quản lý thông số, tuỳ chọn cấu hình và vị trí trong sảnh | M |
| FR-91 | Tải mô hình GLB và ảnh lên Storage, kiểm tra loại tệp và dung lượng tối đa | M |
| FR-92 | Xem trước sảnh và chỉnh toạ độ xe bằng cách kéo thả | S |
| FR-93 | Quản lý đơn, thanh toán, lịch lái thử và yêu cầu liên hệ | M |
| FR-94 | Quản lý người dùng, cấp và thu hồi vai trò | M |
| FR-95 | Thống kê lượt xem xe, số đơn, tổng tiền cọc | C |
| FR-96 | Nhật ký hành động của nhân viên và admin | S |

## 4. Yêu cầu phi chức năng

Các chỉ tiêu dưới đây là đề xuất ban đầu, đo được để nghiệm thu ở mục 11.

| Mã | Nhóm | Yêu cầu | Chỉ tiêu |
| --- | --- | --- | --- |
| NFR-01 | Hiệu năng tải | Sảnh 3D hiện khung hình đầu tiên nhanh, các xe tải dần | Khung đầu ≤ 5 giây trên Wi-Fi/4G; trang chi tiết (LCP) ≤ 2,5 giây |
| NFR-02 | Hiệu năng dựng hình | Sảnh 3D chạy mượt trên máy tính | ≥ 30 FPS trên laptop dùng đồ họa tích hợp; giới hạn pixel ratio tối đa 2 |
| NFR-03 | Dung lượng tài nguyên | Mô hình được nén và tải lười | Mỗi GLB ≤ 10 MB sau nén; texture ≤ 2048×2048; tải trước tổng cộng ≤ 15 MB |
| NFR-04 | Bảo mật truy cập | Mọi truy vấn đều qua chính sách RLS; khóa `service_role` chỉ nằm ở máy chủ | 100% bảng bật RLS; không có khóa bí mật trong mã gửi về trình duyệt |
| NFR-05 | Bảo mật chống lạm dụng | Giới hạn tần suất đăng nhập, chat, tạo đơn; kiểm tra đầu vào; HTTPS; chính sách CSP | Có giới hạn trên mọi endpoint ghi dữ liệu |
| NFR-06 | Toàn vẹn thanh toán | Xác minh chữ ký webhook, đối chiếu số tiền, xử lý lặp an toàn | 0 đơn được cập nhật khi chữ ký sai hoặc số tiền lệch |
| NFR-07 | Khả dụng | Chống DB tạm dừng do không hoạt động trên gói miễn phí | Mục tiêu 99% mỗi tháng; tác vụ định kỳ gọi DB mỗi ngày |
| NFR-08 | Sao lưu | Gói miễn phí của Supabase không có sao lưu tự động, nên tự sao lưu | `pg_dump` hằng ngày lưu ngoài Supabase, giữ 14 ngày; thử khôi phục mỗi quý |
| NFR-09 | Tương thích | Chạy trên trình duyệt phổ biến | Chrome, Edge, Firefox, Safari (2 phiên bản mới nhất); có chế độ 2D khi không có WebGL 2 |
| NFR-10 | Truy cập được | Phần giao diện 2D dùng được bằng bàn phím, đủ tương phản, tôn trọng tùy chọn giảm chuyển động | Đạt mức AA (WCAG 2.2) cho các trang 2D |
| NFR-11 | Đa ngôn ngữ | Chuỗi giao diện tách khỏi mã, không ghi cứng | 100% văn bản qua tệp dịch Việt/Anh |
| NFR-12 | Bảo trì | Mã viết bằng TypeScript, có lint, migration CSDL có phiên bản | Build qua kiểm kiểu và lint mới được hợp nhất |
| NFR-13 | Chi phí | Mọi thành phần nằm trong hạn mức miễn phí | Ghi hạn mức từng dịch vụ; cảnh báo khi dùng trên 80% |
| NFR-14 | Riêng tư | Xử lý dữ liệu cá nhân theo quy định hiện hành của Việt Nam | Có chính sách quyền riêng tư, đồng ý khi thu thập, xoá dữ liệu theo yêu cầu (xem mục 9) |

## 5. Kiến trúc hệ thống và công nghệ

Hệ thống gồm ba khối: trình duyệt, Supabase và một máy chủ Next.js nhỏ cho các việc nhạy cảm.

&#91;embedded content: kiến trúc hệ thống · 3 khối, 4 dịch vụ ngoài\]

Trình duyệt đọc và ghi trực tiếp vào Supabase dưới sự bảo vệ của RLS. Máy chủ Next.js giữ khóa `service_role`, gọi cổng thanh toán, nguồn tỷ giá, mô hình AI và email; cổng thanh toán gọi ngược về bằng webhook.

### 5.1. Công nghệ

| Lớp | Công nghệ | Vai trò |
| --- | --- | --- |
| Giao diện | Next.js, TypeScript, Tailwind CSS, shadcn/ui | Trang 2D, định tuyến, SEO |
| 3D | React Three Fiber, drei, postprocessing | Dựng sảnh, camera, vật liệu, hiệu ứng |
| Chuyển động | GSAP hoặc Framer Motion | Camera bay tới xe, hiệu ứng giao diện |
| Trạng thái | Zustand | Xe đang chọn, cấu hình, ngôn ngữ, tiền tệ |
| Đa ngôn ngữ | Thư viện i18n cho Next.js (ví dụ next-intl) | Giao diện Việt và Anh |
| CSDL | PostgreSQL trên Supabase | Dữ liệu và RLS |
| Xác thực | Supabase Auth | Email, mật khẩu, Google |
| Thời gian thực | Supabase Realtime | Chat, thông báo |
| Lưu trữ tệp | Supabase Storage hoặc CDN ngoài | Mô hình GLB, ảnh, video |
| Máy chủ | Next.js Route Handler | Đơn, thanh toán, webhook, chatbot, tác vụ định kỳ |
| Kiểm thử | Vitest, Playwright | Đơn vị, API, đầu cuối |
| CI/CD | GitHub Actions | Kiểm tra, triển khai, sao lưu |

## 6. Thiết kế cơ sở dữ liệu

CSDL là PostgreSQL trên Supabase, gồm 17 bảng đã có trong `schema.sql` và 5 bảng cần bổ sung cho chat, tỷ giá, cấu hình và webhook. Mọi bảng đều bật RLS.

### 6.1. Quan hệ giữa các bảng

| Bảng cha | Bảng con | Quan hệ |
| --- | --- | --- |
| `auth.users` | `profiles` | 1–1, tự tạo khi đăng ký |
| `brands` | `car_models` | 1–N |
| `car_models` | `cars`, `config_options` | 1–N |
| `cars` | `car_specs` | 1–1 |
| `cars` | `car_media`, `showroom_slots` | 1–N (slot: 1–1) |
| `profiles` | `favorites`, `saved_configs`, `test_drive_bookings`, `reviews`, `notifications`, `conversations` | 1–N |
| `cars` | `favorites`, `saved_configs`, `test_drive_bookings`, `reviews`, `orders` | 1–N |
| `saved_configs` | `orders` | 1–N (tùy chọn) |
| `orders` | `payments` | 1–N |
| `conversations` | `messages` | 1–N |

### 6.2. Từ điển dữ liệu rút gọn

| Bảng | Mục đích | Cột chính |
| --- | --- | --- |
| `profiles` | Hồ sơ và vai trò | id, full\_name, phone, role |
| `brands`, `car_models` | Danh mục hãng và mẫu xe | name, body\_type, description |
| `cars` | Xe cụ thể trong kho | slug, vin, year, price (VND), status, condition, glb\_url, thumbnail\_url |
| `car_specs` | Thông số kỹ thuật | horsepower, torque\_nm, top\_speed\_kmh, accel\_0\_100, transmission |
| `car_media` | Ảnh, video, panorama | type, url, sort\_order |
| `config_options` | Tuỳ chọn màu, mâm, nội thất | type, name, price\_delta, material\_key, value\_hex |
| `showroom_slots` | Vị trí xe trong sảnh | pos\_x, pos\_y, pos\_z, rot\_y, scale |
| `favorites`, `saved_configs` | Yêu thích và cấu hình đã lưu | user\_id, car\_id, options\_json, total\_price |
| `test_drive_bookings` | Lịch lái thử | scheduled\_at, status |
| `orders`, `payments` | Đơn đặt cọc và giao dịch | total\_price, deposit\_amount, status; provider, transaction\_ref, amount |
| `inquiries`, `reviews`, `notifications`, `audit_logs` | Liên hệ, đánh giá, thông báo, nhật ký | theo `schema.sql` |

### 6.3. Bổ sung so với `schema.sql` đã có

| Thay đổi | Nội dung |
| --- | --- |
| Cột `orders.expires_at` | Thời điểm hết hạn giữ chỗ; tác vụ định kỳ huỷ đơn quá hạn và nhả xe |
| Cột song ngữ | Các cột văn bản hiển thị (mô tả xe, mô tả mẫu, tên tuỳ chọn) đổi sang `jsonb` dạng `{"vi": "...", "en": "..."}` |
| Bảng `exchange_rates` | currency, rate\_per\_vnd, fetched\_at, source; cập nhật mỗi ngày |
| Bảng `conversations` | id, customer\_id, staff\_id, kind (nhân viên hoặc bot), status, created\_at |
| Bảng `messages` | id, conversation\_id, sender\_type (khách, nhân viên, bot), sender\_id, content, created\_at, read\_at |
| Bảng `app_settings` | key, value; chứa tỷ lệ cọc, thời gian giữ chỗ, giới hạn chat |
| Bảng `webhook_events` | provider, event\_id (duy nhất), payload, processed\_at; dùng để chống xử lý lặp webhook |

Ngoài ra, bảng `cars` thêm các cột `model_license`, `model_author` và `model_source_url` để ghi giấy phép, tác giả và nguồn của mô hình 3D (mục 9.2).

### 6.4. Ràng buộc và chính sách RLS

- Một xe chỉ có tối đa một đơn đang xử lý (chỉ mục duy nhất có điều kiện trên `orders`).
- Không có hai lịch lái thử còn hiệu lực cùng giờ trên một xe.
- Trạng thái xe tự đổi theo trạng thái đơn bằng trigger.
- Danh mục xe công khai: ai cũng đọc, chỉ nhân viên ghi.
- Dữ liệu cá nhân (đơn, yêu thích, cấu hình, lịch, tin nhắn): chủ sở hữu và nhân viên đọc được.
- Người dùng không tự đổi vai trò của mình.
- Bảng `payments` và `webhook_events` chỉ máy chủ ghi được (khóa `service_role`); khách chỉ đọc giao dịch của mình.
- `audit_logs` chỉ admin đọc.

## 7. Thiết kế tích hợp và API

Phần đọc dữ liệu và dữ liệu cá nhân đơn giản đi thẳng từ trình duyệt tới Supabase và được RLS bảo vệ. Mọi thao tác nhạy cảm (tạo đơn, thanh toán, chatbot, tác vụ định kỳ) đi qua Route Handler của Next.js dùng khóa `service_role`.

### 7.1. Các endpoint phía máy chủ

| Endpoint | Ai gọi | Nhiệm vụ |
| --- | --- | --- |
| `POST /api/orders` | Khách hàng | Kiểm tra xe còn trống, tính giá và tiền cọc phía máy chủ, tạo đơn, đặt `expires_at` |
| `POST /api/payments/create` | Khách hàng | Tạo giao dịch và trả về đường dẫn cổng thanh toán |
| `POST /api/payments/webhook/{provider}` | Cổng thanh toán | Xác minh chữ ký, đối chiếu số tiền, ghi `payments`, cập nhật đơn, chống xử lý lặp qua `webhook_events` |
| `GET /api/payments/return` | Khách (trình duyệt) | Trang kết quả; chỉ hiển thị, không dùng để ghi nhận thanh toán |
| `POST /api/chat/bot` | Khách vãng lai, khách hàng | Nhận câu hỏi, truy vấn CSDL, gọi mô hình AI, có giới hạn tần suất |
| `POST /api/cron/expire-orders` | Tác vụ định kỳ | Huỷ đơn quá hạn giữ chỗ, nhả xe |
| `POST /api/cron/exchange-rates` | Tác vụ định kỳ | Lấy tỷ giá mới, ghi vào `exchange_rates` |
| `POST /api/cron/keepalive` | Tác vụ định kỳ | Gọi CSDL để không bị tạm dừng trên gói miễn phí |

Các endpoint cron yêu cầu một mã bí mật trong header; tác vụ định kỳ chạy bằng `pg_cron` của Supabase hoặc GitHub Actions (cần kiểm tra hạn mức khi triển khai).

### 7.2. Thanh toán

- Bọc cổng thanh toán sau một giao diện chung `PaymentProvider` (tạo giao dịch, xác minh webhook, tra cứu trạng thái, hoàn tiền), mỗi cổng là một adapter riêng như VNPay, MoMo hoặc Stripe.
- Tiền cọc luôn tính ở máy chủ từ giá trong CSDL, không tin số tiền do trình duyệt gửi lên.
- Webhook là nguồn sự thật duy nhất để đổi trạng thái đơn. Trang kết quả chỉ đọc trạng thái đã lưu.
- Khóa bí mật, mã merchant và khóa ký đặt trong biến môi trường của máy chủ.
- Triển khai theo hai môi trường: sandbox của cổng để phát triển và kiểm thử, môi trường thật chỉ bật khi đã có hợp đồng merchant (xem mục 9).

### 7.3. Tỷ giá và đa tiền tệ

- Giá gốc lưu bằng VND. Giao diện quy đổi khi hiển thị bằng tỷ giá lấy từ bảng `exchange_rates`.
- Tỷ giá lấy mỗi ngày một lần từ một nguồn có gói miễn phí; nguồn cụ thể và điều khoản sử dụng cần chọn và kiểm tra trước khi triển khai.
- Nếu lấy tỷ giá lỗi, hệ thống dùng tỷ giá gần nhất và hiện thời điểm cập nhật.
- Giá quy đổi chỉ để tham khảo; tiền cọc và thanh toán luôn bằng VND.

### 7.4. Chatbot

1. Nhận câu hỏi và ngôn ngữ hiện tại của người dùng.
2. Truy vấn CSDL lấy các xe, thông số và quy trình liên quan.
3. Gửi câu hỏi kèm dữ liệu đó cho mô hình AI, yêu cầu chỉ trả lời từ dữ liệu được cung cấp.
4. Trả kết quả về khung chat; lưu lịch sử nếu khách đã đăng nhập.

Hạn mức miễn phí của nhà cung cấp mô hình AI thấp, thay đổi theo thời gian và xem trong bảng điều khiển của nhà cung cấp. Vì vậy khi vượt hạn mức hoặc lỗi, chatbot phải hạ cấp: trả lời câu hỏi thường gặp bằng nội dung soạn sẵn và mời khách chuyển sang nhân viên.

### 7.5. Thời gian thực

- Tin nhắn chat và thông báo dùng Supabase Realtime trên bảng `messages` và `notifications`, mỗi người chỉ nhận dữ liệu mà RLS cho phép.
- Gói miễn phí có giới hạn kết nối đồng thời và số tin nhắn mỗi tháng, nên chỉ mở kênh khi khách mở khung chat.

## 8. Thiết kế giao diện và trải nghiệm 3D

Giao diện tối ưu cho màn hình máy tính từ 1280 px trở lên. Sảnh 3D là trang chủ; các trang còn lại là giao diện 2D dùng Tailwind CSS và shadcn/ui.

### 8.1. Danh sách màn hình

| Màn hình | Đường dẫn | Ai dùng |
| --- | --- | --- |
| Sảnh 3D | `/` | Mọi người |
| Danh sách lưới 2D, tìm kiếm và lọc | `/cars` | Mọi người |
| Chi tiết xe (3D, thông số, thư viện) | `/cars/[slug]` | Mọi người |
| Cấu hình xe | `/cars/[slug]/configure` | Mọi người, lưu cần đăng nhập |
| So sánh xe | `/compare` | Mọi người |
| Đăng nhập, đăng ký, đặt lại mật khẩu | `/login`, `/register`, `/reset` | Khách vãng lai |
| Hồ sơ, yêu thích, đơn, lịch lái thử | `/account/*` | Khách hàng |
| Kết quả thanh toán | `/checkout/result` | Khách hàng |
| Quản trị: xe, đơn, lịch, hội thoại, người dùng, nhật ký | `/admin/*` | Nhân viên, admin |

Khung chat là một widget nổi ở góc dưới phải, có mặt trên mọi màn hình công khai. Đặt lịch lái thử và đặt cọc mở dưới dạng hộp thoại trên trang chi tiết xe.

### 8.2. Tương tác trong sảnh 3D

- Thanh công cụ cố định: đổi ngôn ngữ, đổi tiền tệ, chuyển 3D/2D, tìm kiếm, đăng nhập.
- Rê chuột lên xe: xe sáng lên, hiện nhãn tên và giá.
- Bấm vào xe: camera bay tới xe trong khoảng 1 giây, bảng thông tin trượt ra từ bên phải; nút quay lại đưa camera về vị trí sảnh.
- Trong bảng thông tin: nút Cấu hình, Đặt cọc, Lái thử, Yêu thích, So sánh.
- Xe đã giữ chỗ hoặc đã bán hiện dải trạng thái và vô hiệu nút đặt cọc.

### 8.3. Quy ước mô hình GLB

| Hạng mục | Quy ước |
| --- | --- |
| Định dạng | `.glb`, nén bằng Draco hoặc Meshopt |
| Dung lượng | ≤ 10 MB mỗi xe; texture ≤ 2048×2048 |
| Đơn vị và trục | Mét; trục Y hướng lên; đầu xe hướng +Z |
| Gốc toạ độ | Giữa gầm xe, sát mặt đất |
| Tên material cần đổi được | `body_paint`, `wheel_rim`, `interior_main` (khớp cột `material_key`) |
| Không chứa | Ánh sáng, camera, nền; sảnh tự cung cấp |
| Nguồn và giấy phép | Ghi nguồn, tác giả và giấy phép của từng mô hình (xem mục 9) |

### 8.4. Tối ưu hiệu năng 3D

- Tải xe theo nhu cầu, ưu tiên xe gần camera; giải phóng bộ nhớ khi xe rời khỏi tầm nhìn.
- Chỉ vẽ lại khi có thay đổi (render theo nhu cầu) để máy không chạy hết công suất khi đứng yên.
- Hạ chất lượng tự động (pixel ratio, bóng, hậu kỳ) khi FPS tụt dưới 30.
- Dùng bóng tiếp xúc và môi trường HDRI nhẹ thay vì bóng động nặng.
- Chiến lược dự phòng: không có WebGL 2 hoặc máy yếu thì hiện lưới 2D kèm ảnh thumbnail.

## 9. Bảo mật, pháp lý và tuân thủ

Nhận thanh toán thật là yêu cầu có điều kiện pháp lý mà một cá nhân không có sẵn. Đây là ràng buộc lớn nhất của dự án, cần giải quyết trước khi bật thanh toán thật. Phần này chỉ nêu yêu cầu kỹ thuật và các điểm cần xác minh, không phải tư vấn pháp lý.

### 9.1. Điều kiện nhận thanh toán thật

- VNPay cho biết đối tượng đăng ký là hộ kinh doanh, doanh nghiệp hoặc tổ chức có giấy tờ pháp lý hợp lệ; hồ sơ gồm giấy chứng nhận đăng ký kinh doanh, ảnh cơ sở kinh doanh và tài khoản ngân hàng nhận tiền ([VNPAY, hướng dẫn đăng ký VNPAY-QR](https://vnpay.vn/dang-ky-vnpay-qr-cho-cua-hang-00izi3uzy80zq)). Trang này nói về VNPAY-QR; điều kiện riêng của cổng thanh toán trực tuyến cần hỏi trực tiếp VNPay.
- MoMo, Stripe và các cổng khác có yêu cầu riêng, cần kiểm tra trước khi chọn.
- Khi chưa có tư cách kinh doanh: hệ thống chạy với sandbox của cổng, phần tích hợp thật đã viết sẵn sau giao diện `PaymentProvider` và chỉ cần đổi khóa.
- Mua bán xe thật, thu tiền cọc thật kéo theo nghĩa vụ kinh doanh, thuế và thông báo website thương mại điện tử theo quy định hiện hành; cần hỏi cơ quan có thẩm quyền hoặc luật sư.

### 9.2. Giấy phép mô hình 3D

- Mỗi mô hình phải có giấy phép cho phép dùng trong dự án thương mại. Giấy phép chỉ dùng phi thương mại (NonCommercial) không được phép dùng cho website bán hàng.
- Giấy phép yêu cầu ghi nguồn (ví dụ CC-BY) thì phải hiện tên tác giả và liên kết ngay trên trang chi tiết xe.
- Lưu giấy phép, đường dẫn nguồn và ngày tải của từng mô hình trong CSDL (cột bổ sung cho `cars`).

### 9.3. Thương hiệu và nội dung

- Tên hãng và hình dáng xe của Ferrari, Lamborghini, Bugatti và các hãng khác là nhãn hiệu có bảo hộ. Website bán xe thật dùng những tên này cần là đại lý được ủy quyền hoặc bán xe đã qua sử dụng một cách trung thực.
- Nếu không phải đại lý chính hãng, trang phải nêu rõ không liên kết với hãng, và chỉ đăng xe thật sự có trong tay.
- Không đăng thông tin xe, giá hoặc tình trạng sai lệch so với thực tế.

### 9.4. Dữ liệu cá nhân

- Thu thập tối thiểu: email, họ tên, số điện thoại, nội dung chat và lịch sử đơn.
- Hiển thị chính sách quyền riêng tư, xin đồng ý rõ ràng khi đăng ký và trước khi gửi nội dung chat cho mô hình AI của bên thứ ba.
- Cho phép khách xem, sửa và xoá dữ liệu của mình (FR-22, FR-24).
- Đối chiếu với văn bản hiện hành về bảo vệ dữ liệu cá nhân của Việt Nam trước khi công khai.
- Không lưu số thẻ hoặc thông tin tài khoản ngân hàng của khách; việc đó do cổng thanh toán đảm nhận.

### 9.5. Bảo mật kỹ thuật

| Mối đe dọa | Biện pháp |
| --- | --- |
| Truy cập trái quyền dữ liệu | RLS trên mọi bảng; kiểm thử policy với từng vai trò |
| Lộ khóa `service_role` | Chỉ dùng ở máy chủ; không dùng tiền tố biến môi trường công khai; không đưa lên Git |
| Giả mạo webhook thanh toán | Xác minh chữ ký, đối chiếu số tiền, chống xử lý lặp |
| Sửa giá phía trình duyệt | Giá và tiền cọc tính lại ở máy chủ |
| Tải tệp độc hại | Chỉ nhận `.glb`, `.webp`, `.jpg`, `.mp4`; giới hạn dung lượng; chỉ nhân viên được tải lên |
| Spam và dò mật khẩu | Giới hạn tần suất, CAPTCHA ở biểu mẫu công khai |
| Chatbot bị dẫn dắt (prompt injection) | Chatbot chỉ được đọc dữ liệu công khai, không có quyền ghi, không nhận lệnh thay đổi đơn hoặc giá |
| Mất dữ liệu | Sao lưu hằng ngày ngoài Supabase (NFR-08) |

### 9.6. Văn bản hiển thị trên website

Điều khoản sử dụng, chính sách quyền riêng tư, chính sách đặt cọc và hoàn cọc (tỷ lệ, thời hạn, điều kiện mất cọc), thông tin liên hệ và chủ sở hữu website.

## 10. Triển khai, vận hành và chi phí

Với ngân sách 0 đồng, hệ thống chạy được ở quy mô nhỏ nhưng có ba điểm chặn khi chuyển sang kinh doanh thật: gói hosting miễn phí của Vercel chỉ dành cho mục đích phi thương mại, gói miễn phí của Supabase không sao lưu và tự tạm dừng, và lưu lượng tải mô hình 3D dễ vượt hạn mức.

### 10.1. Hạng mục hạ tầng và giới hạn

| Hạng mục | Phương án miễn phí | Giới hạn cần biết |
| --- | --- | --- |
| CSDL, Auth, Realtime | Supabase Free | 500 MB CSDL, 2 project, tự tạm dừng sau 1 tuần không hoạt động, không có sao lưu tự động, 200 kết nối Realtime đồng thời, 2 triệu tin nhắn mỗi tháng, nhật ký giữ 1 ngày ([Supabase Pricing](https://supabase.com/pricing)) |
| Lưu lượng tải tệp | Supabase Storage | Gói Free có 5 GB egress mỗi tháng; với mô hình 10 MB thì chỉ khoảng 500 lượt tải đầy đủ |
| Hosting Next.js | Vercel Hobby | Điều khoản chỉ cho phép dùng Hobby cho mục đích cá nhân hoặc phi thương mại, và có thể dừng dự án không báo trước ([Vercel Terms of Service, mục 4](https://vercel.com/legal/terms)) |
| Chatbot AI | Gói miễn phí của nhà cung cấp mô hình | Hạn mức thấp, thay đổi và xem trong bảng điều khiển; hết hạn mức thì yêu cầu bị từ chối |
| Email xác minh và thông báo | Dịch vụ gửi email có gói miễn phí | SMTP mặc định của Supabase giới hạn số thư; cần cấu hình SMTP riêng khi có người dùng thật |
| Tác vụ định kỳ | `pg_cron` hoặc GitHub Actions | Cần kiểm tra hạn mức khi cấu hình |
| Sao lưu | GitHub Actions chạy `pg_dump`, lưu ở nơi khác | Tự vận hành, tự thử khôi phục |
| Giám sát lỗi và thời gian hoạt động | Dịch vụ có gói miễn phí | Giới hạn số sự kiện; cần chọn dịch vụ cụ thể |
| Tên miền | Tên miền phụ miễn phí của nền tảng | Tên miền riêng tốn phí hằng năm; website bán hàng thật nên có tên miền riêng |

### 10.2. Phương án đề xuất theo giai đoạn

| Giai đoạn | Hosting | Thanh toán | Mục đích |
| --- | --- | --- | --- |
| Phát triển và demo | Vercel Hobby, 2 project Supabase (một cho dev, một cho demo) | Sandbox | Hoàn thiện tính năng, thử nghiệm, bày portfolio |
| Trước khi nhận tiền thật | Chuyển sang nền tảng cho phép dùng thương mại | Sandbox, đang làm thủ tục merchant | Đủ điều kiện pháp lý, bật sao lưu |
| Vận hành thật | Nền tảng thương mại; nên nâng Supabase lên gói trả phí để có sao lưu và không tạm dừng | Thật | Nhận cọc thật |

Phương án hosting thay Vercel Hobby (ví dụ Cloudflare hoặc Netlify) cần được kiểm tra điều khoản thương mại và khả năng chạy Next.js trước khi chọn; tài liệu này chưa xác minh.

Nên đặt các mô hình 3D và ảnh ở dịch vụ lưu trữ có CDN và không tính phí egress (ví dụ Cloudflare R2, cần xác minh hạn mức), để tránh vượt 5 GB egress của Supabase.

### 10.3. Quy trình phát hành (CI/CD)

1. Mỗi lần đẩy mã lên GitHub, chạy kiểm kiểu, lint và kiểm thử tự động.
2. Nhánh chính được triển khai tự động lên môi trường chạy; mỗi pull request có bản xem trước.
3. Thay đổi CSDL đi qua tệp migration có phiên bản, chạy trên project dev trước rồi mới áp vào project thật.
4. Lịch sao lưu hằng ngày và lịch giữ kết nối CSDL chạy bằng GitHub Actions hoặc `pg_cron`.

### 10.4. Vận hành

- Theo dõi lỗi và thời gian hoạt động; cảnh báo khi dùng trên 80% hạn mức của bất kỳ dịch vụ nào (NFR-13).
- Kiểm tra định kỳ: giao dịch kẹt ở trạng thái chờ, đơn quá hạn chưa huỷ, sai lệch giữa báo cáo cổng thanh toán và bảng `payments`.
- Bảo trì thư viện: cập nhật phụ thuộc định kỳ, đặc biệt bản vá bảo mật.

## 11. Kế hoạch kiểm thử và tiêu chí nghiệm thu

Trọng tâm kiểm thử là bốn rủi ro lớn nhất: phân quyền dữ liệu, thanh toán, đặt trùng xe và hiệu năng 3D.

### 11.1. Các loại kiểm thử

| Loại | Công cụ gợi ý | Phạm vi |
| --- | --- | --- |
| Kiểm thử đơn vị | Vitest | Hàm tính giá, tiền cọc, quy đổi tiền tệ, xác minh chữ ký webhook |
| Kiểm thử CSDL và RLS | SQL chạy trên bản Postgres cục bộ | Mỗi bảng với từng vai trò: khách vãng lai, khách hàng A, khách hàng B, nhân viên, admin |
| Kiểm thử API | Vitest hoặc Playwright API | Tạo đơn, thanh toán, webhook, chatbot, cron |
| Kiểm thử đầu cuối (E2E) | Playwright | Các luồng chính ở mục 11.2 |
| Kiểm thử hiệu năng | Lighthouse, Chrome DevTools, đồng hồ FPS | Thời gian tải, FPS, bộ nhớ trên máy cấu hình thấp |
| Kiểm thử tương thích | Thủ công trên bốn trình duyệt | Sảnh 3D, configurator, thanh toán |
| Kiểm thử bảo mật | Danh sách kiểm tra OWASP, quét phụ thuộc | Mục 9.5 |

### 11.2. Kịch bản E2E bắt buộc

1. Khách vãng lai mở sảnh, bấm vào xe, xem thông tin, đổi ngôn ngữ và tiền tệ.
2. Khách đăng ký, xác minh email, đăng nhập, thêm xe vào yêu thích.
3. Khách cấu hình xe, tạo đơn, thanh toán thành công trên sandbox, đơn chuyển đã cọc, xe chuyển đã giữ chỗ.
4. Thanh toán thất bại hoặc hết hạn: đơn bị huỷ, xe nhả về còn trống.
5. Hai khách cùng đặt cọc một xe: chỉ một người tạo được đơn.
6. Webhook gửi hai lần hoặc sai chữ ký: đơn không bị cập nhật sai.
7. Khách đặt lịch lái thử; nhân viên xác nhận; khách nhận thông báo.
8. Khách chat với nhân viên và chatbot; chatbot hạ cấp khi vượt hạn mức.
9. Nhân viên thêm xe và tải mô hình; xe xuất hiện trong sảnh.
10. Khách thường cố gọi trang quản trị hoặc đọc dữ liệu của người khác: bị từ chối.

### 11.3. Tiêu chí nghiệm thu bản phát hành đầu

| Tiêu chí | Yêu cầu đạt |
| --- | --- |
| Chức năng | Toàn bộ yêu cầu mức M chạy đúng; 10 kịch bản E2E đều qua |
| Phân quyền | 0 lỗi truy cập trái quyền trong bộ kiểm thử RLS |
| Thanh toán | 0 đơn bị cập nhật sai khi webhook sai chữ ký, trùng lặp hoặc lệch số tiền |
| Hiệu năng | Đạt NFR-01 đến NFR-03 trên máy kiểm thử |
| Sao lưu | Khôi phục thành công một bản sao lưu lên project thử |
| Giấy phép | Mọi mô hình 3D có ghi giấy phép và nguồn |

## 12. Lộ trình triển khai theo giai đoạn

Bốn giai đoạn đầu dựng phần bắt buộc, giai đoạn 5 thêm phần nên có, giai đoạn 6 đưa hệ thống ra môi trường thật.

&#91;embedded content: lộ trình · 6 giai đoạn, mỗi giai đoạn một cổng kiểm tra\]

Chưa gắn mốc ngày vì ngày hoàn thành phụ thuộc quỹ thời gian của người làm; các giai đoạn xếp theo thứ tự phụ thuộc. Phần nhận tiền thật chỉ được bật ở giai đoạn 6, khi điều kiện ở mục 9 đã đủ.

## 13. Rủi ro và các điểm cần quyết định

Nhóm rủi ro lớn nhất đều xuất phát từ việc kết hợp "triển khai thật, thanh toán thật" với "ngân sách 0 đồng, một người làm".

### 13.1. Rủi ro

| Mã | Rủi ro | Mức độ | Giảm thiểu |
| --- | --- | --- | --- |
| R1 | Chưa có tư cách kinh doanh để ký hợp đồng merchant và nhận thanh toán thật | Cao | Chạy sandbox, viết sẵn adapter, đổi khóa khi đủ điều kiện |
| R2 | Vercel Hobby không được dùng cho mục đích thương mại | Cao | Chuyển sang nền tảng cho phép trước khi mở bán |
| R3 | Supabase Free tạm dừng và không có sao lưu tự động | Cao | Tác vụ giữ kết nối, sao lưu `pg_dump` hằng ngày, nâng gói khi có doanh thu |
| R4 | Giấy phép mô hình 3D không cho phép dùng thương mại | Cao | Kiểm tra từng mô hình, lưu giấy phép, thay mô hình vi phạm |
| R5 | Phạm vi lớn so với một người làm | Cao | Làm theo giai đoạn, chốt MVP trước, để chat và chatbot vào giai đoạn sau |
| R6 | Vượt 5 GB egress do tải mô hình 3D | Trung bình | CDN ngoài, nén mô hình, tải lười |
| R7 | Hết hạn mức chatbot miễn phí | Trung bình | Giới hạn tần suất, hạ cấp về câu trả lời soạn sẵn và chuyển nhân viên |
| R8 | Sảnh 3D chậm trên máy yếu | Trung bình | LOD, hạ chất lượng tự động, chế độ 2D |
| R9 | Dùng tên thương hiệu xe mà không được phép | Trung bình | Ghi rõ không liên kết hãng; chỉ đăng xe có thật |
| R10 | Nhận được lệnh giả qua chatbot (prompt injection) | Thấp | Chatbot chỉ đọc, không có quyền ghi |

### 13.2. Các điểm cần quyết định

| Quyết định | Đề xuất tạm | Người quyết |
| --- | --- | --- |
| Tư cách kinh doanh để nhận thanh toán thật (hộ kinh doanh, công ty, hợp tác với đại lý) | Chưa có; dùng sandbox | Chủ dự án |
| Cổng thanh toán đầu tiên | VNPay | Chủ dự án |
| Tỷ lệ cọc | 5% giá xe, admin đổi được | Chủ dự án |
| Thời gian giữ chỗ khi thanh toán | 15 phút | Chủ dự án |
| Chính sách hoàn cọc | Cần viết và hiển thị trước khi thanh toán | Chủ dự án |
| Nền tảng hosting thương mại thay Vercel Hobby | Cần so sánh điều khoản | Chủ dự án |
| Nhà cung cấp mô hình AI cho chatbot | Dùng gói miễn phí, có hạ cấp | Chủ dự án |
| Nguồn tỷ giá miễn phí | Cần chọn và kiểm tra điều khoản | Chủ dự án |
| Danh sách xe và nguồn mô hình 3D ban đầu | 5 xe mẫu như trong seed | Chủ dự án |
| Tên miền và thương hiệu website | Chưa có | Chủ dự án |

## Nguồn tham khảo

Chứa các điều khoản và hạn mức có thể thay đổi; đã đọc ngày 08/12/2026 và cần kiểm tra lại trước khi quyết định.

- [Supabase Pricing](https://supabase.com/pricing): giới hạn gói Free, sao lưu, tạm dừng, egress, Realtime.
- [Vercel Terms of Service, mục 4](https://vercel.com/legal/terms): gói Hobby chỉ cho mục đích cá nhân hoặc phi thương mại.
- [VNPAY, hướng dẫn đăng ký VNPAY-QR](https://vnpay.vn/dang-ky-vnpay-qr-cho-cua-hang-00izi3uzy80zq): đối tượng và hồ sơ đăng ký merchant.
