# Giấy phép và ghi nguồn nội dung

Mọi mô hình 3D và ảnh xe trên trang công khai phải có giấy phép cho phép dùng thương mại và có chỗ ghi tác giả, nguồn. Phần này nêu yêu cầu kỹ thuật và thao tác, không phải tư vấn pháp lý.

## Giấy phép được nhận cho mô hình 3D

Cơ sở dữ liệu chỉ nhận 4 giá trị này cho `cars.model_license` (ràng buộc `cars_model_license_allowed`); giá trị khác bị từ chối:

| Giá trị | Nghĩa | Phải hiện tên tác giả? |
| --- | --- | --- |
| `CC0-1.0` | Công khai, không ràng buộc | Không bắt buộc, vẫn ghi |
| `CC-BY-4.0` | Dùng thương mại được, bắt buộc ghi tác giả và nguồn | **Bắt buộc**, ngay trên trang chi tiết xe |
| `Sketchfab-Standard` | Giấy phép chuẩn của Sketchfab cho mô hình mua hoặc được cấp quyền dùng thương mại | Ghi tác giả; xem điều khoản của đúng mô hình |
| `Owned` | Mô hình do dự án tự làm hoặc có hợp đồng | Ghi người tạo |

Mô hình Sketchfab mà tác giả ghi rõ CC0 trong tiêu đề hoặc mô tả (ví dụ các xe "FREE Concept Car … public domain (CC0)" của Unity Fan) thì ghi `CC0-1.0`, dù ô giấy phép của Sketchfab hiện "Free Standard": tuyên bố CC0 của tác giả rộng hơn. Chụp lại phần mô tả có chữ CC0 làm bằng chứng.

Không nhận: mọi giấy phép có chữ `NC` (NonCommercial), `ND` (NoDerivatives, vì ta nén và đổi tên material), và **CC-BY-SA cho mô hình** (xem dưới).

Ràng buộc `cars_glb_needs_attribution`: xe có `glb_url` phải có đủ `model_license`, `model_author`, `model_source_url`, nếu không CSDL từ chối.

## Ghi tác giả và nguồn

### Mô hình 3D

Điền ba trường khi upload GLB trong admin:

- `model_author`: tên tác giả như trên trang mô hình;
- `model_source_url`: link trang mô hình (Sketchfab), không phải link tải;
- `model_license`: một trong 4 giá trị ở bảng trên.

Trang chi tiết xe tự hiện dòng "Mô hình 3D: {tác giả} · {giấy phép} · nguồn" (component `ModelCredit`). Chụp trang mô hình lúc tải về (xem phần lưu bằng chứng).

### Ảnh

Mỗi ảnh trong `car_media` có `credit` (tác giả), `license` (ghi đúng mã trên trang nguồn, ví dụ `CC-BY-4.0`, `CC0-1.0`, `CC-BY-SA-4.0`), `source_url` (trang ảnh, ví dụ trang Wikimedia Commons). Ảnh có `credit` thì hiện dòng "Ảnh: {tác giả} · {giấy phép}" dưới ảnh. Các cột này không bị CSDL ràng buộc, nên người nhập phải tự kiểm giấy phép trước khi lưu.

### Phong cảnh của phòng 3D

Hai ảnh trong `public/scenes/` lấy từ Poly Haven, [giấy phép CC0](https://polyhaven.com/license), không bắt buộc ghi tác giả. Tải ngày 2026-12-22, bản 4K HDR:

| Cảnh | Nguồn |
| --- | --- |
| `parking` (bãi đỗ đêm) | <https://polyhaven.com/a/rooftop_night> |
| `sunset` (đường hoàng hôn) | <https://polyhaven.com/a/pink_sunrise> |

Thêm hoặc đổi cảnh: đặt tệp `.hdr` gốc vào `Models/scenes/` (không commit), sửa danh sách trong `scripts/scenes/build.mjs` rồi chạy `npm run scenes:build`.

### Bản đồ ở chân trang

`src/assets/showroom-map.webp` là ảnh tĩnh dựng ngày 2026-12-22 từ kiểu bản đồ tối của [OpenFreeMap](https://openfreemap.org), đổi màu theo web, tâm 11.9399, 108.4593. Dữ liệu của OpenStreetMap theo giấy phép ODbL, nên dòng ghi nguồn trên ảnh (OpenFreeMap, OpenMapTiles, OpenStreetMap) **bắt buộc giữ**. Đổi địa chỉ thì sửa `src/lib/showroom.ts`, phần `Footer` trong `messages/` và dựng lại ảnh.

### Phông chữ

Sáu tệp trong `src/app/fonts-archivo/` là phông Archivo do Google Fonts chia sẵn, © 2020 The Archivo Project Authors (<https://github.com/Omnibus-Type/Archivo>), theo [SIL Open Font License 1.1](https://openfontlicense.org). Ghi chú bản quyền có sẵn trong từng tệp. Các tệp đã được cắt gọn bằng `fontTools` để tải nhanh: chữ thường giữ độ đậm 400 đến 700 ở bề rộng thường, tiêu đề (`wide-*`) chỉ giữ độ đậm 600 ở bề rộng 118%, bỏ hinting. Giấy phép cho phép sửa như vậy, tên phông này không bị giữ riêng. Không bán riêng phông. Hai tệp `src/assets/share/wide-*.ttf` là hai tệp `wide-*` tương ứng đổi sang TTF, dùng để vẽ ảnh xem trước khi chia sẻ đường dẫn.

### Âm thanh trong sảnh

Bốn tệp âm thanh do chủ dự án chọn và tải từ Pixabay, theo [Pixabay Content License](https://pixabay.com/service/license-summary/): dùng thương mại được, không bắt buộc ghi nguồn, nhưng **không được phân phối lại riêng tệp âm thanh**. Kho mã này công khai nên **không commit các tệp này**. Chúng nằm trong bucket `site-sound` của Supabase, mỗi dự án (dev, demo) một bản, tải lên bằng tay ở trang quản trị Supabase với đúng tên tệp dưới đây. Bản gốc để tải lên nằm ở `local-assets/sound/` trên máy của chủ dự án (đã có trong `.gitignore`). Thiếu tệp nào thì tiếng đó im lặng, trang vẫn chạy bình thường. Âm lượng chỉnh trong `src/components/lobby/hall-sound.ts`. Tiếng gió khi chuyển cảnh và tiếng của xe điện do mã tạo ra, không có tệp.

| Tệp | Mã trên Pixabay |
| --- | --- |
| `music.mp3` | 347074 (có đăng ký Content ID: video quay lại trang có thể bị YouTube nhận diện nhạc) |
| `door.mp3` | 102141 |
| `engine.mp3` | 521106 |
| `click.mp3` | 124476 |

### Biểu tượng

Biểu tượng lấy từ [Tabler Icons](https://tabler.io/icons), giấy phép MIT, không bắt buộc ghi nguồn trên trang.

## CC-BY-SA chỉ dùng cho ảnh

CC-BY-SA có điều khoản chia sẻ tương tự: bản chỉnh sửa phải phát hành cùng giấy phép. Ta nén, đổi tên material và đổi định dạng mô hình nên bản của ta là bản phái sinh. Vì vậy:

- mô hình CC-BY-SA **không dùng**, và CSDL cũng không nhận giá trị này;
- ảnh CC-BY-SA dùng được **nếu để nguyên, không chỉnh sửa** (không cắt, không chỉnh màu, không ghép chữ), vẫn ghi tác giả, giấy phép, link nguồn. Cần ảnh khác kích thước thì chọn bản kích thước phù hợp có sẵn trên trang nguồn.

## Giấy phép của tác giả không thay quyền nhãn hiệu của hãng (SRS 9.3)

Giấy phép CC-BY, CC0 của tác giả mô hình hoặc ảnh chỉ nói về quyền tác giả của mô hình hoặc ảnh. Tên hãng và hình dáng xe của Ferrari, Lamborghini, Bugatti và các hãng khác vẫn là nhãn hiệu có bảo hộ, giấy phép của tác giả không cấp quyền này. Vì vậy:

- mọi trang công khai giữ dòng "Dữ liệu minh hoạ, không liên kết với các hãng xe";
- xe vẫn mang nhãn dữ liệu mẫu;
- việc dùng tên hãng được xem lại ở GĐ6 trước khi nhận tiền thật; bán xe thật dưới tên hãng cần là đại lý ủy quyền hoặc bán xe đã qua sử dụng một cách trung thực.

## Lưu bằng chứng giấy phép

Giấy phép trên Sketchfab hoặc Wikimedia có thể bị tác giả đổi hoặc gỡ về sau. Mỗi mô hình và ảnh phải có ảnh chụp trang nguồn (thấy tên tác giả, giấy phép, ngày) lúc tải về.

- Lưu vào thư mục riêng **ngoài repo** (ví dụ `Showroom-licences/{slug-xe}/`), sao lưu cùng nơi lưu các bản gốc.
- Đặt tên `{slug-xe}-model-YYYY-MM-DD.png`, `{slug-xe}-photo-01-YYYY-MM-DD.png`.
- Không commit ảnh chụp vào repo (đó là tài liệu nội bộ, có thể kèm thông tin tài khoản trên trang).
