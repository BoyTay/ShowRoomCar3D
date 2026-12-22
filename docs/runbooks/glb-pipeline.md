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
| Tên cho phòng 3D | Không bắt buộc, xem [Tên trong GLB](#tên-trong-glb) |
| Không chứa | Ánh sáng, camera, nền; sảnh tự cung cấp |
| Nguồn và giấy phép | Có tác giả, nguồn, giấy phép: xem [content-licensing.md](content-licensing.md) |

## Tên trong GLB

Phòng 3D (`/cars/<slug>/3d`) nhận ra xe có gì qua tên trong tệp. Thiếu tên nào thì nút tương ứng không hiện.

| Tên | Loại | Ý nghĩa |
| --- | --- | --- |
| `light_front`, `light_rear` | Material | Phần phát sáng của đèn trước, đèn sau. Tách riêng khỏi viền crôm. Có màu phát sáng sẵn thì web giữ màu đó |
| `door_*`, ví dụ `door_left` | Node (Empty trong Blender) | Một cánh cửa: gốc đặt ở bản lề, các phần của cửa là con của nó. Custom property `open` là góc mở `[x, y, z]` theo trục của node, tính bằng độ, ví dụ `[0, -60, 0]` |
| `seat_driver`, `seat_passenger` | Node rỗng | Vị trí mắt người ngồi, nhìn về +Z của node. Có ít nhất một ghế thì hiện nút "Ngồi trong xe". Cần một custom property bất kỳ, nếu không `prune` sẽ bỏ node rỗng |

Trong Blender, bật **Include → Custom Properties** khi xuất glTF để giữ `open`. Cửa gắn vào bộ xương (skin) không dùng được trực tiếp; phải chuyển thành mesh thường như `shapeTalvik` trong `concept-cars.mjs`.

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

## Năm xe mẫu trong seed

Năm xe trong `supabase/seeds/02_catalog.sql` là xe ý tưởng tên tự đặt, dùng mô hình có giấy phép thương mại. Script `scripts/glb/concept-cars.mjs` làm phần việc riêng cho từng xe rồi gọi `optimize.mjs` với `--map` đã chọn sẵn:

```bash
node scripts/glb/concept-cars.mjs Models
```

`Models/` (ngoài git) chứa 5 tệp tải về đúng tên như bảng. Kết quả nằm ở `Models/optimized/<slug>.glb`, upload ở admin cho đúng xe.

| Xe (slug) | Tệp tải về | Nguồn | Giấy phép |
| --- | --- | --- | --- |
| `solvane-aria-gt-2025` | `CarConcept.glb` | [Khronos glTF Sample Assets, Car Concept](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept) | CC-BY 4.0, ghi tác giả bắt buộc |
| `talvik-lumen-e-2026` | `free_concept_car_011__-_public_domain_cc0.glb` | [Sketchfab, Unity Fan, Concept Car 011](https://sketchfab.com/3d-models/free-concept-car-011-public-domain-cc0-099f72bca4494ef9af317e8d76cd99af) | CC0 |
| `kestralis-k9-2024` | `free_concept_car_025__-_public_domain_cc0.glb` | [Concept Car 025](https://sketchfab.com/3d-models/free-concept-car-025-public-domain-cc0-e3a65443d3e44c33b594cec591c01c05) | CC0 |
| `orvenne-vesper-2025` | `free_concept_car_039_-_public_domain_cc0.glb` | [Concept Car 039](https://sketchfab.com/3d-models/free-concept-car-039-public-domain-cc0-f17b9d37e0e34f15b4c2e417a98f5ed6) | CC0 |
| `merovic-nox-2024` | `free_concept_car_040__-_public_domain_cc0.glb` | [Concept Car 040](https://sketchfab.com/3d-models/free-concept-car-040-public-domain-cc0-9363e93183274ea1bad403ea6fe3ee79) | CC0 |

Việc script làm thêm, ngoài `optimize.mjs`:

- **Bỏ logo của bên thứ ba.** Bốn xe Unity Fan có chữ hãng lốp thật trên normal map hông lốp, nên bỏ hết texture của material `rubber___tires.001`. Car Concept có logo Khronos và 3D Commerce ở biển số (node `License Plate`), logo vô lăng (node `InteriorSteeringEmblem`), hông lốp (material `Tireside`) và một texture phát sáng dùng chung; script xoá hai node, bỏ texture hông lốp và tắt phần phát sáng dùng texture logo.
- **Bỏ biến thể màu** `KHR_materials_variants` của Car Concept (showroom tự đổi màu `body_paint`), và ghi vào `asset.copyright` rằng tệp đã được chỉnh sửa, như CC-BY yêu cầu.
- **Đặt gốc toạ độ** giữa mặt đáy, bánh chạm y = 0. Cả 5 mô hình đã hướng đầu xe về +Z, đơn vị mét, nên không xoay hay đổi tỉ lệ.

- **Đặt tên cho phòng 3D.** Tách đèn trước của 039 và 040 khỏi viền crôm, gắn cửa của Car Concept và 011 vào bản lề, gán `wheel_rim` cho phần mâm nhìn thấy, đặt vị trí ghế.
- **Bỏ chữ của người dựng mô hình** ("Unity FAN" ở mũi và đuôi xe 040).

Ba xe 025, 039, 040 không có nội thất nên `interior_main` chỉ báo cảnh báo; tuỳ chọn nội thất của các xe này sẽ không đổi được màu.

## Sảnh 3D

Mỗi xe hiện trong sảnh nhờ một dòng `public.showroom_slots`. Xe chưa có dòng này không xuất hiện trong sảnh 3D (vẫn có trong danh sách `/cars`).

- **Đơn vị và trục.** Mét, mặt phẳng sàn là X–Z, `pos_y = 0` (bánh chạm sàn). Camera mặc định đứng ở phía +Z và nhìn về −Z.
- **Hướng xe.** `rot_y` tính bằng radian, quay quanh trục Y. Đầu xe hướng +Z khi `rot_y = 0` (khớp quy ước của mô hình ở mục trên), nên xe đối mặt với camera.
- **Bố cục mẫu.** Cung tròn bán kính 22 m, tâm `(0, 10)`, 5 xe tại `θ = −36°, −18°, 0°, 18°, 36°`: `pos_x = 22·sinθ`, `pos_z = 10 − 22·cosθ`, `rot_y = −θ`, làm tròn 3 chữ số. Xe giữa nằm ở `(0, −12)`, hai đầu cung ở `x = ±12.931`.

Đặt lại 5 xe demo về đúng bố cục của seed (SQL Editor của Supabase Studio hoặc `psql`):

```sql
update public.showroom_slots set pos_x = -12.931, pos_y = 0, pos_z = -7.798,  rot_y = 0.628  where car_id = 'c0000000-0000-4000-8000-000000000001';
update public.showroom_slots set pos_x = -6.798,  pos_y = 0, pos_z = -10.923, rot_y = 0.314  where car_id = 'c0000000-0000-4000-8000-000000000002';
update public.showroom_slots set pos_x = 0,       pos_y = 0, pos_z = -12,     rot_y = 0      where car_id = 'c0000000-0000-4000-8000-000000000003';
update public.showroom_slots set pos_x = 6.798,   pos_y = 0, pos_z = -10.923, rot_y = -0.314 where car_id = 'c0000000-0000-4000-8000-000000000004';
update public.showroom_slots set pos_x = 12.931,  pos_y = 0, pos_z = -7.798,  rot_y = -0.628 where car_id = 'c0000000-0000-4000-8000-000000000005';
```

Sửa SQL trực tiếp không làm mới bộ nhớ đệm của sảnh. Dùng màn hình admin (nó gọi `updateTag("lobby")`), hoặc đợi hết thời hạn cache, hoặc khởi động lại máy chủ.

**Cache của tệp GLB.** Từ Giai đoạn 3, admin upload GLB với `cacheControl: 31536000` (1 năm). Đường dẫn chứa UUID mới ở mỗi lần upload nên thay mô hình là đổi URL, không sợ cache cũ. Tệp GLB upload trước Giai đoạn 3 vẫn có cache 1 giờ (mặc định của Storage); muốn cache 1 năm thì upload lại tệp đó.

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
