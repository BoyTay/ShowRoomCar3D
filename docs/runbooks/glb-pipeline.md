# Quy trình chuẩn hoá mô hình GLB

Mô hình tải từ Sketchfab hiếm khi đạt ngay quy ước của showroom. Script `npm run glb:optimize` chuẩn hoá tệp, rồi kiểm lại bằng chính bộ kiểm (`inspectGlb`) mà máy chủ sẽ dùng khi upload ở trang admin.

## Quy ước (SRS 8.3)

| Hạng mục | Quy ước |
| --- | --- |
| Định dạng | `.glb` (GLB 2.0), nén Meshopt (`EXT_meshopt_compression`) hoặc Draco |
| Dung lượng | ≤ 10 MB mỗi xe; texture ≤ 2048×2048 |
| Đơn vị và trục | Mét; trục Y hướng lên; đầu xe hướng +Z |
| Gốc toạ độ | Giữa gầm xe, sát mặt đất |
| Tên material | `body_paint` (bắt buộc), `wheel_rim`, `interior_main` (nên có, thiếu chỉ cảnh báo) |
| Không chứa | Ánh sáng, camera, nền; sảnh tự cung cấp |
| Nguồn và giấy phép | Có tác giả, nguồn, giấy phép: xem [content-licensing.md](content-licensing.md) |

## Các bước

1. **Chọn mô hình.** Chỉ lấy mô hình có giấy phép trong bảng ở [content-licensing.md](content-licensing.md). Ghi lại tác giả, link và giấy phép ngay lúc đó. Ưu tiên mô hình có material tách riêng sơn, mâm và nội thất.
2. **Tải về.** Trên Sketchfab chọn Download 3D model, định dạng **glTF** (thư mục) hoặc **GLB**. Giữ bản gốc ở ngoài repo.
3. **Liệt kê material.** Tên material của tác giả thường là `Material.001`, `Paint_Red`, … nên cần biết tên trước khi đổi:

   ```bash
   npm run glb:optimize -- duong-dan/xe.glb --list
   ```

   Lệnh in danh sách material và kích thước từng texture rồi thoát, không ghi tệp. Mở mô hình trong trình xem (bước 5) để biết material nào là sơn thân, mâm, nội thất.
4. **Chuẩn hoá.** Đổi tên material theo `--map <tên chuẩn>=<tên cũ>` (lặp được nhiều lần):

   ```bash
   npm run glb:optimize -- duong-dan/xe.glb xe-chuan.glb \
     --map body_paint=Paint_Red --map wheel_rim=Rim --map interior_main=Seat
   ```

   Script chạy theo thứ tự: bỏ camera và đèn, đổi tên material, `dedup` (không gộp material), `prune`, nén texture sang WebP và thu về tối đa 2048×2048, nén mesh bằng Meshopt, ghi tệp, rồi kiểm và in báo cáo. Tên `--map` không có trong mô hình thì script báo `material <tên> không có`, thoát mã 1 và không ghi tệp. Kết quả `KHÔNG ĐẠT` cũng thoát mã 1 (tệp vẫn được ghi để xem).
5. **Kiểm bằng mắt.** Mở tệp kết quả bằng https://gltf-viewer.donmccurdy.com (kéo thả tệp, xử lý trên máy bạn):
   - trục **+Y hướng lên**: xe đứng trên mặt phẳng XZ;
   - **đầu xe hướng +Z**;
   - **gốc ở giữa gầm xe, sát mặt đất**: gốc toạ độ nằm dưới bụng xe, bánh xe chạm mặt phẳng y = 0;
   - đơn vị là mét: xe dài khoảng 4 đến 5 m.
6. **Upload.** Trong admin, mở xe, điền giấy phép, tác giả, link nguồn ở mục "Giấy phép mô hình" và lưu (xem [content-licensing.md](content-licensing.md)); chưa đủ bốn trường thì không tải mô hình lên được. Sau đó tải tệp lên mục "Mô hình 3D": trình duyệt đưa tệp thẳng lên Storage, máy chủ tải về và kiểm lại bằng `inspectGlb`. Có lỗi (không phải cảnh báo) thì tệp bị xoá khỏi Storage và báo từng lỗi; cảnh báo (thiếu `wheel_rim`, `interior_main`) vẫn nhận tệp và hiện lại sau khi tải lên.

Script không tự sửa trục, tỉ lệ hay gốc toạ độ. Nếu bước 5 lệch, chỉnh trong Blender (Apply Scale, đặt Origin, xoay trục) rồi xuất lại GLB trước khi chạy script.

## Lỗi thường gặp

| Triệu chứng | Nguyên nhân và cách xử lý |
| --- | --- |
| `missing_material (body_paint)` | Chưa `--map body_paint=<tên cũ>`, hoặc mô hình dùng một material cho cả xe. Tách material trong Blender. |
| `material <tên> không có` | Sai chính tả hoặc khác hoa thường. So với kết quả `--list`. |
| `đã có material tên …` | Tên chuẩn đã có sẵn ở một material khác. Đổi tên material đó trước, hoặc bỏ `--map`. |
| `too_large` | Hơn 10 MB sau nén. Giảm số đỉnh (Decimate trong Blender) hoặc bỏ phần không cần (khoang máy, gầm). Mô hình gốc trên 50 MB thường không đạt. |
| `texture_too_large` | Script đã thu về 2048; còn lỗi nghĩa là tệp chưa qua script. Chạy lại script, hoặc xuất lại texture nhỏ hơn từ Blender. |
| `external_resource` | Có ảnh hoặc buffer dùng `uri` (liên kết ngoài hoặc `data:`). Máy chủ từ chối vì trình duyệt khách sẽ tải từ máy chủ lạ. Chạy tệp qua script (script nhúng mọi thứ vào GLB) hoặc xuất lại từ Blender dưới dạng GLB. |
| `texture_unreadable` | Texture nhúng ở định dạng không đọc được kích thước (KTX2, AVIF…), nên không kiểm được giới hạn 2048. Dùng PNG, JPEG hoặc WebP. |
| `no_compression` | Chạy tệp qua script chứ không upload thẳng bản tải về. |
| `has_camera` / `has_light` | Đã bị script bỏ. Thấy lỗi khi upload nghĩa là chưa qua script. |
| `Không đọc được … như glTF/GLB` | Tệp hỏng, hoặc nén Draco (script không giải nén Draco). Tải lại, hoặc nhập vào Blender rồi xuất GLB không nén. |
| Texture duy nhất một màu biến mất | `prune` thay texture đơn sắc bằng màu cơ bản của material. Đây là hành vi đúng, hình không đổi. |
| In dòng `prune: Removed types…` | Nhật ký của thư viện, không phải lỗi. |
