# Giai đoạn 3 – Sảnh 3D – Thiết kế

Ngày: 2026-12-21 · Trạng thái: **đã duyệt (2026-12-21)** · Nguồn: SRS (gốc repo) mục 3.1, 8.2–8.4, NFR-01/02/09; kế hoạch 6 giai đoạn (https://claude.ai/artifact/EpqzkXUTE9MoC29PZRNTGr) mục "Giai đoạn 3"; thiết kế và quyết định GĐ2 trong `docs/superpowers/`.

## 1. Mục đích

Trang chủ `/` trở thành sảnh trưng bày 3D: khách mở trang là thấy một sảnh tối, sang trọng, các xe đứng trên bục; rê chuột thì xe sáng lên kèm tên và giá, bấm thì camera bay tới xe và bảng thông tin trượt ra. Đây là phần "wow" của portfolio, nhưng không được làm hỏng những gì GĐ2 đã đạt (LCP, truy cập bằng bàn phím, egress miễn phí). Máy yếu hoặc không có WebGL 2 vẫn xem được xe ở dạng lưới 2D.

**Yêu cầu phủ:** FR-01, FR-02, FR-03, FR-04, FR-05 (M) · FR-06 (S, gần như miễn phí khi đã có FR-05) · NFR-01, NFR-02, NFR-09.

**Cổng G3:** khung hình đầu của sảnh ≤ 5 giây trên 4G giả lập · ≥ 30 FPS trên laptop đồ hoạ tích hợp · tổng tải trước ≤ 15 MB · tắt WebGL thì vào lưới 2D · chạy trên Chrome, Edge, Firefox, Safari · E2E kịch bản 1 và 9 qua. Thêm điều kiện riêng của dự án: LCP mobile của `/` và `/cars/[slug]` vẫn ≤ 2,5 giây.

**Hướng đã chọn (chủ dự án chốt 2026-12-21):** hướng 1, *sảnh liền một khối*: một sảnh tối, sàn bóng, xe trên bục theo toạ độ trong CSDL; nút ←/→ đưa camera lướt từ xe này sang xe khác, vẫn xoay tự do được.

## 2. Mục tiêu, ngoài phạm vi, điều cấm

**Mục tiêu**
- `/` hiển thị sảnh 3D dựng bằng React Three Fiber, xe đặt theo `showroom_slots`, tải từng xe theo nhu cầu.
- Camera: kéo để xoay, cuộn để phóng to thu nhỏ trong giới hạn, ←/→ (và nút trên màn hình) để chuyển xe, Enter để mở xe đang chọn, Esc để quay về sảnh.
- Rê chuột (hoặc focus bàn phím) lên xe: bục sáng lên, nhãn hãng, mẫu, năm, giá theo tiền tệ đang chọn.
- Bấm xe: camera bay tới trong khoảng 1 giây, bảng thông tin trượt từ phải, URL đổi thành `/{locale}/cars/{slug}`; nút quay lại và nút Back của trình duyệt đưa camera về sảnh.
- Màn tải có tiến độ; tự chuyển lưới 2D khi không có WebGL 2, khi máy quá yếu, hoặc khi mất ngữ cảnh WebGL. Nút chuyển 3D/2D.
- Bản điện thoại rút gọn: ít xe trong bộ nhớ cùng lúc, pixel ratio thấp, tắt phản chiếu.
- Trình xem 3D một xe trên `/cars/[slug]` (nút "Xem 3D", tải lười) và xem trước GLB trong `/admin/cars/[id]`, dùng chung thành phần xe của sảnh. GĐ2 đã hoãn hai việc này sang GĐ3.
- Đo FPS, khung đầu, tổng dung lượng, LCP; ghi bảng G3 vào README.

**Ngoài phạm vi (giai đoạn sau)**
- Tự quay quanh xe, xem nội thất 360° (FR-07, GĐ5); âm thanh động cơ (FR-08, C).
- Đổi màu sơn/mâm/nội thất trên mô hình (FR-30, GĐ5). Sảnh hiện màu gốc của GLB.
- Nút Đặt cọc, Lái thử, Cấu hình, So sánh trong bảng thông tin: GĐ4/GĐ5 thêm. GĐ3 chỉ có "Xem chi tiết" và "Yêu thích".
- Kéo thả toạ độ xe trong admin (FR-92, GĐ5). GĐ3 giữ ô nhập toạ độ của GĐ2.
- WebGPU/TSL. Xem 4.3.
- Tìm kiếm ngay trong sảnh (thanh công cụ SRS 8.2 dẫn sang `/cars` để tìm).

**Điều cấm (làm vậy là thất bại dù chạy được)**
- Canvas 3D hoặc thư viện three/R3F nằm trên đường tới LCP: phần tử LCP của `/` phải là HTML/ảnh do máy chủ render, bundle 3D tải sau khi trang đã vẽ.
- Tải hết GLB ngay khi mở trang, hoặc tải lại một GLB mỗi lần quay về sảnh (egress 5 GB/tháng của Supabase là trần cứng, SRS R6).
- Sảnh chạy vòng render liên tục khi đứng yên (SRS 8.4, máy nóng và hao pin).
- Xe chỉ dùng được bằng chuột: mọi thao tác chính phải làm được bằng bàn phím và trình đọc màn hình phải đọc được danh sách xe.
- Gọi CDN bên ngoài lúc chạy (bộ giải nén Draco của Google, HDRI từ CDN của drei). CSP ở GĐ4 sẽ chặn chúng.

## 3. Ràng buộc đã kiểm

| Ràng buộc | Nguồn | Hệ quả |
| --- | --- | --- |
| `@react-three/fiber` 9.8.2 cần React ≥ 19 < 19.4, three ≥ 0.156; `@react-three/drei` 10.7.9 cần fiber ^9 | `npm view` 2026-12-21 | Hợp với React 19.3.1 và three 0.187 đang có. Ghim đúng phiên bản như các gói khác |
| `useGLTF` của drei mặc định tải bộ giải nén Draco từ gstatic | skill threejs-react-three-fiber | Gọi `useGLTF(url, false)` (tắt Draco); GLB của dự án nén Meshopt, bộ giải nén nằm sẵn trong bundle |
| `<Environment preset=…>` của drei tải HDRI từ CDN | tài liệu drei | Dựng môi trường bằng `Lightformer` (không tải tệp), bake một lần |
| 5 GLB demo 1,8–3,3 MB, tổng ≈ 11,9 MB | `Models/optimized/` | Phải tải dần; lúc mở trang chỉ tải xe đang chọn và xe kề bên |
| Supabase Free egress 5 GB + 5 GB cached/tháng | thiết kế GĐ2 | Đường dẫn GLB đã chứa UUID (không bao giờ đổi nội dung) nên đặt `cacheControl` một năm khi upload; trình duyệt giữ GLB giữa các lần ghé |
| LCP mobile demo hiện ≈ 2,25 s (Vercel hnd1) | README G2, PR 8–9 | Không thêm gì chặn render vào `/cars/[slug]`; trình xem 3D ở đó chỉ tải khi bấm |
| `/` và layout dùng `cacheComponents`; tiền tệ đọc từ cookie | `next.config.ts`, GĐ2 5.8 | Dữ liệu xe của sảnh đọc qua hàm `"use cache"` không cookie; giá theo tiền tệ là một lỗ động trong `<Suspense>` |
| Next đồng bộ `window.history.pushState` với router | `node_modules/next/dist/docs/app/getting-started/linking-and-navigating.md` mục Native History API | Đổi URL khi bấm xe mà không rời trang sảnh |
| drei `ContactShadows`, `Text` chưa chạy trên WebGPURenderer | skill threejs-react-three-fiber | Giữ WebGLRenderer (WebGL 2), đúng với SRS mục 2.4 |
| Vitest chạy môi trường `node` | `vitest.config.mts` | Logic sảnh (hàng đợi tải, chọn mức chất lượng, toán camera) viết thành hàm thuần để test không cần WebGL |

## 4. Các hướng đã cân nhắc

**4.1. Bố cục sảnh** (chủ dự án chọn): (1) sảnh liền một khối, **chọn**; (2) mỗi xe một phòng kiểu Cartier: nhẹ nhất trên điện thoại nhưng bỏ ý nghĩa của toạ độ slot và mất cảm giác đi dạo; (3) lái xe dạo quanh kiểu Bruno Simon: tốn công gấp nhiều lần, xa SRS.

**4.2. Đổi URL khi bấm xe**

| Hướng | Được | Mất | Kết luận |
| --- | --- | --- | --- |
| A. `history.pushState` sang `/{locale}/cars/{slug}`, lắng nghe `popstate` | Không rời trang, camera và canvas giữ nguyên; tải lại trang hay mở link chia sẻ thì vào trang chi tiết thật (đã prerender, LCP tốt) | Phải tự đồng bộ trạng thái sảnh với URL | **Chọn** |
| B. Intercepting route `(.)cars/[slug]` + parallel route | Cách "chuẩn" của Next cho modal | Thêm một nhánh route song song cho mọi locale, khó đi cùng `cacheComponents` và trang chi tiết đang prerender; canvas dễ bị remount | Loại |
| C. Chỉ đổi query `?car=slug` | Đơn giản nhất | Sai yêu cầu FR-04 (URL phải là trang của xe) | Loại |

**4.3. Renderer**: WebGL 2 (**chọn**) vì SRS yêu cầu, mọi trình duyệt mục tiêu có, và các tiện ích drei cần dùng chạy ổn. WebGPU/TSL (như IVRESS) để lại; khi cần chỉ đổi `gl` của Canvas, nhưng phải thay `ContactShadows`.

**4.4. Sàn phản chiếu**: `MeshReflectorMaterial` của drei vẽ cảnh thêm một lần mỗi khung. Chọn **hai mức chất lượng**: mức cao dùng reflector độ phân giải 512 có làm mờ; mức thấp (điện thoại, máy yếu) dùng sàn bóng thường (roughness thấp, phản chiếu môi trường) và bóng tiếp xúc bake một lần. Loại hướng "luôn có reflector" vì khó giữ 30 FPS trên đồ hoạ tích hợp.

**4.5. Điều khiển camera**: `CameraControls` của drei (**chọn**) vì có sẵn chuyển động mượt `setLookAt(..., true)` cho cú bay ~1 giây, giới hạn góc/khoảng cách, và tự `invalidate()` với `frameloop="demand"`. Loại `OrbitControls` + tự viết tween (phải tự lo nội suy và ngắt khi người dùng kéo giữa chừng).

## 5. Thiết kế

**5.1. Dữ liệu.** Không thêm migration. Hàm `getLobbyCars()` trong `src/lib/catalog/lobby.ts` (`"use cache"`, client công khai, lọc `is_published`, gắn tag mới `LOBBY_TAG = "lobby"`, `cacheLife("minutes")`) trả về cho mỗi xe đã publish **có slot**: `id, slug, brandName, modelName, year, priceVnd, status, thumbnailUrl, glbUrl, slot {x, y, z, rotY, scale}`, sắp theo `pos_x`. Xe publish mà chưa có slot không vào sảnh 3D (vẫn có trong lưới 2D và `/cars`). Xe có slot nhưng chưa có GLB hiện bằng tấm ảnh đứng (billboard) từ `thumbnailUrl`. Để sảnh tự cập nhật khi nhân viên sửa xe, slot hay GLB: `invalidateCar()` và `invalidateCatalog()` trong `src/lib/catalog/cache.ts` gọi thêm `updateTag(LOBBY_TAG)`, và `saveSlot` (hiện chỉ `refresh()`, đã kiểm 2026-12-21) gọi thêm `invalidateCar(carId)`. Unit test bảo đảm cả hai hàm invalidate đều chạm `LOBBY_TAG`.

**5.2. Trang `/`.** Server Component render ngay:
- Tiêu đề `h1` + một dòng giới thiệu, nằm chồng lên vùng sảnh (phần tử LCP là chữ, không phải canvas).
- **Poster**: nền gradient tối bằng CSS, cùng tông với sảnh, nên khi canvas thay vào không bị nháy màu. Không dùng ảnh chụp sảnh (sẽ thành phần tử LCP nặng).
- **Lưới 2D** của các xe trong sảnh (dùng lại `CarCard`), vừa là chế độ 2D vừa là nội dung cho máy không JS và cho công cụ tìm kiếm.
- Đảo khu `LobbyIsland` (client) trong `<Suspense>` nhận danh sách xe và thông tin tiền tệ (cookie, lỗ động). Đảo này kiểm khả năng thiết bị rồi `next/dynamic(..., { ssr: false })` tải gói 3D sau `requestIdleCallback` (dự phòng `setTimeout`), tức là sau khi trang đã vẽ.
- Header giữ nguyên (đổi ngôn ngữ, tiền tệ, đăng nhập); thêm nút 3D/2D và liên kết "Tìm xe" tới `/cars` trong thanh công cụ của sảnh.

**5.3. Chọn chế độ (FR-05, FR-06).** Hàm thuần `pickInitialMode({ webgl2, saved, reducedData, deviceMemory, cores, coarsePointer })`:
- Không có WebGL 2 → `2d` kèm thông báo "Thiết bị không hỗ trợ 3D".
- Người dùng đã chọn trước (localStorage `lobby-mode`) → theo đó.
- `navigator.connection.saveData` bật, hoặc `deviceMemory ≤ 2`, hoặc `hardwareConcurrency ≤ 2` → `2d` kèm nút "Vẫn xem 3D".
- Còn lại → `3d`. Mức chất lượng ban đầu: `low` nếu `coarsePointer` hoặc màn hình < 768 px, ngược lại `high`.

Trong lúc chạy, `PerformanceMonitor` của drei đo FPS: tụt dưới 30 thì hạ `high → low` (tắt reflector, pixel ratio 1); vẫn tụt ở mức `low` (`onFallback`) thì chuyển `2d`, ghi lý do, hiện thông báo kèm nút "Thử lại 3D". Mất ngữ cảnh WebGL (`webglcontextlost`) cũng chuyển `2d`. Nút 3D/2D lưu lựa chọn vào localStorage.

**5.4. Cảnh.** `<Canvas frameloop="demand" dpr={[1, 2]} shadows={false}>` (mức thấp `dpr={1}`; giới hạn 2 theo NFR-02).
- Sàn: mặt phẳng tối, mức cao `MeshReflectorMaterial` (resolution 512, blur, mixStrength vừa phải), mức thấp `meshStandardMaterial` bóng.
- Ánh sáng: `<Environment resolution={256} frames={1}>` với vài `Lightformer` dạng tấm (đèn trần dài kiểu studio chụp xe, theo tinh thần Oryzo/Hubtown: một nguồn sáng chính có chủ đích trên nền tối) + một `ambientLight` yếu. Không có đèn đổ bóng thời gian thực.
- Bóng: `ContactShadows` dưới mỗi xe, `frames={1}` (bake khi xe vừa tải xong, gọi lại khi xe đổi).
- Bục: trụ thấp với viền phát sáng (`emissive`); trạng thái hover/chọn tăng cường độ viền. Không dùng post-processing outline (tốn một lượt vẽ toàn màn hình).
- Sương nhẹ (`fog`) để các xe xa chìm vào nền, che rìa sảnh.
- Mỗi xe một `<group>` ở `slot.{x,y,z}`, `rotation-y = slot.rotY`, `scale = slot.scale`. Gốc toạ độ GLB đã ở giữa gầm theo quy ước 8.3.

**5.5. Tải xe (FR-01, SRS 8.4).** Một store Zustand `lobbyStore` giữ: danh sách xe, `focusedIndex`, `selectedSlug`, `hoveredSlug`, `quality`, trạng thái tải từng xe (`idle | queued | loading | ready | error`) và tiến độ. Hàm thuần `planLoads({ cars, cameraPos, focusedIndex, loaded, budget })` trả về xe cần tải tiếp và xe cần giải phóng:
- Ưu tiên: xe đang chọn > hai xe kề nó > theo khoảng cách tới camera. Ở mức cao, khi xe đầu tiên đã xong thì tải nốt mọi xe còn lại, vẫn trong ngân sách xe và trần tải tự động: 45 MB ở mức cao, 12 MB ở mức thấp (cập nhật 2026-12-30).
- Đồng thời tối đa 2 tải (máy tính) hoặc 1 (mức thấp).
- Ngân sách bộ nhớ: ở mức cao giữ đủ 12 chỗ của sảnh, 3 xe ở mức thấp (cập nhật 2026-12-30, trước đó là 5 và 3). Sảnh tự hạ chất lượng vì chậm thì vẫn giữ số xe của mức ban đầu; vượt thì giải phóng xe xa nhất không được chọn (`dispose` geometry, material, texture và `useGLTF.clear(url)`). GLB vẫn nằm trong cache HTTP của trình duyệt nên tải lại không tốn egress.
- Tải bằng `fetch` có theo dõi byte để có tiến độ thật, rồi `GLTFLoader.parseAsync` với `MeshoptDecoder`. Lý do không dùng `useGLTF` trực tiếp: cần tiến độ theo từng xe và cần huỷ khi xe bị giải phóng. (Builder có thể chọn `useGLTF` + `useProgress` nếu chứng minh được tiến độ và huỷ.)
- Chưa tải xong: billboard ảnh `thumbnailUrl` trên bục (không có ảnh thì dáng xe phủ bạt, cập nhật 2026-12-22) + vòng tiến độ nhỏ. Lỗi tải: billboard + nhãn "Không tải được mô hình", xe vẫn bấm được (mở bảng thông tin).

**5.6. Màn tải.** Lớp phủ DOM trên poster: thanh tiến độ = tiến độ của xe đang chọn (xe đầu tiên khán giả nhìn thấy), cộng chữ "Đang chuẩn bị sảnh". Sảnh (sàn, bục, billboard) hiện ngay khi gói 3D tải xong, không đợi GLB, nên khung đầu chỉ phụ thuộc gói JS. Lớp phủ mờ dần khi xe đang chọn đã sẵn sàng hoặc sau 8 giây (khi đó từng xe tự hiện tiến độ trên bục).

**5.7. Camera và điều khiển (FR-02).** `CameraControls` giới hạn: góc nhìn không xuống dưới sàn (polar 20°–85°), khoảng cách 3–25 m, không pan ra ngoài sảnh (`setBoundary` theo hộp bao các slot + lề). Hàm thuần `carViewPose(slot)` tính vị trí camera và điểm nhìn cho một xe (đứng chéo 3/4 phía trước đầu xe theo `rotY`, cao 1,4 m, cách 5,5 m nhân `scale`), `lobbyOverviewPose(slots)` cho toàn cảnh. Bàn phím (khi canvas hoặc thanh điều khiển có focus): ←/→ xe trước/sau (vòng quanh), Enter mở xe đang chọn, Esc về sảnh, +/− phóng to thu nhỏ. Nút ‹ › trên màn hình làm điều tương tự (và vuốt trái/phải trên màn cảm ứng). `prefers-reduced-motion`: camera nhảy thẳng thay vì bay.

**5.8. Rê chuột và nhãn (FR-03).** `onPointerOver/Out` trên group của xe đặt `hoveredSlug`; con trỏ thành `pointer`; bục sáng lên. Nhãn DOM (drei `Html` có `portal` tới lớp phủ, không `occlude="blending"`) phía trên xe: hãng, mẫu, năm, giá. Giá dùng `formatMoney` + tỷ giá của GĐ2, tiền tệ theo cookie; VND luôn có, ngoại tệ kèm chữ "tham khảo" như GĐ2. Chỉ hiện nhãn của xe đang hover hoặc đang được focus (không hiện cả năm nhãn cùng lúc).

**5.9. Truy cập.** Cạnh canvas có một danh sách DOM ẩn thị giác nhưng đọc được (`role="list"`), mỗi xe một `<button>` "Hãng Mẫu Năm, giá …, trạng thái …". Focus một nút = hover xe đó (camera không bay), Enter = bấm xe. Canvas có `aria-hidden`, thanh điều khiển có hướng dẫn phím (`aria-describedby`). axe chạy trên `/` ở cả hai chế độ.

**5.10. Bấm xe (FR-04).** Bấm (hoặc Enter): `selectedSlug = slug`, camera bay tới `carViewPose` (~1 s), `history.pushState({ lobby: slug }, "", carPath)` với `carPath` dựng bằng helper đường dẫn của next-intl (tiếng Việt là locale mặc định, không có tiền tố: `/cars/{slug}`; tiếng Anh `/en/cars/{slug}`). Bảng thông tin trượt từ phải (DOM, `role="dialog"` không modal, focus chuyển vào tiêu đề bảng): ảnh nhỏ, tên, năm, giá, nhãn trạng thái (dải `holding/reserved/sold` như FR-12), 3–4 thông số chính, nút "Xem chi tiết" (link thật tới trang chi tiết), nút Yêu thích (Server Action của GĐ2), nút "‹ Về sảnh". Về sảnh = `history.back()` nếu mục lịch sử hiện tại là của sảnh, ngược lại `replaceState("/")`; `popstate` → bỏ chọn, camera về toàn cảnh, focus trả về nút của xe trong danh sách DOM. ←/→ khi đang mở bảng: chuyển sang xe kế và `replaceState` URL (không chất đống lịch sử). Bấm vào khoảng trống (`onPointerMissed`) không đóng bảng (dễ bấm nhầm khi kéo xoay).

Dữ liệu bảng lấy từ `getLobbyCars()` (đã có trong trang) + thông số từ chính truy vấn đó (thêm `horsepower`, `accel0100`, `topSpeedKmh` vào select). Không gọi máy chủ khi bấm xe.

**5.11. Bản điện thoại.** Mức `low`, `dpr={1}`, ngân sách 3 xe, 1 tải đồng thời, không reflector, nhãn hiện cố định ở đáy màn hình thay vì nổi trên xe, vuốt để chuyển xe, chạm một lần = chọn xe (không có hover). Bảng thông tin thành tấm trượt từ dưới lên.

**5.12. Trình xem 3D một xe.** Thành phần `CarStage` (Canvas + sàn mức thấp + Lightformer + `CameraControls` quay quanh một xe, `frameloop="demand"`) dùng chung bộ tải ở 5.5.
- `/cars/[slug]`: nút "Xem 3D" cạnh ảnh đại diện; bấm mới tải gói 3D và GLB, mở trong `<dialog>` như panorama của GĐ2. Không đụng vào ảnh LCP.
- `/admin/cars/[id]`: mục "Mô hình 3D" có nút "Xem trước" dùng `CarStage`, giúp nhân viên thấy hướng xe, gốc toạ độ, tỉ lệ trước khi publish.

**5.13. Upload GLB.** `uploadToSignedUrl` cho GLB đặt `cacheControl: "31536000"` (đường dẫn có UUID nên nội dung không bao giờ đổi). Ảnh giữ như cũ. Runbook ghi: tệp đã upload trước GĐ3 có cache 1 giờ, upload lại nếu muốn.

**5.14. Toạ độ slot của seed.** Đổi seed từ một hàng thẳng sang một vòng cung nhẹ quanh điểm nhìn toàn cảnh (5 xe, cách nhau ~7 m, `rot_y` để đầu xe chếch về phía camera), cho bố cục giống phòng trưng bày hơn. Bản demo đã có dữ liệu nên seed không chạy lại: runbook ghi sẵn đoạn SQL `update showroom_slots …` để chủ dự án chạy trong SQL Editor của Supabase demo, hoặc nhập tay ở admin.

**5.15. Thư viện thêm.** `@react-three/fiber` 9.8.2, `@react-three/drei` 10.7.9, `zustand` 5.1.0 (SRS mục 5 đã chọn Zustand). Không thêm `@react-three/postprocessing`. Kiểm kích thước gói 3D sau build (ghi vào README), mục tiêu ≤ 350 KB gzip cho chunk sảnh.

**5.16. Kiểm thử.**
- Unit (Vitest, node): `pickInitialMode`, `planLoads` (ưu tiên, giới hạn đồng thời, ngân sách, giải phóng), `carViewPose`/`lobbyOverviewPose`, ánh xạ dữ liệu `getLobbyCars` (xe không slot bị bỏ, không GLB → billboard), hàm định dạng nhãn giá.
- E2E (Playwright, Chromium headless dùng WebGL phần mềm):
  - Kịch bản 1: khách mở `/`, chờ `data-lobby-ready`, dùng danh sách DOM focus một xe → nhãn hiện đúng tên và giá; Enter → URL là `/cars/<slug>`, bảng hiện; Back → URL `/`, bảng đóng; đổi ngôn ngữ và tiền tệ → nhãn đổi theo.
  - Kịch bản 9: nhân viên tạo xe, nhập slot, upload GLB mẫu, publish → mở `/`, xe có trong danh sách sảnh và trạng thái tải của nó thành `ready`.
  - WebGL tắt (`addInitScript` làm `getContext('webgl2')` trả `null`) → lưới 2D và thông báo.
  - axe trên `/` ở chế độ 3D và 2D.
- Đo cổng G3 (thủ công, ghi bảng README như G1/G2): khung đầu trên Lighthouse 4G giả lập (mốc: thời điểm `data-lobby-ready`, ghi bằng `performance.mark`); FPS bằng bộ đếm bật qua `?debug=fps` trên laptop đồ hoạ tích hợp của chủ dự án; tổng byte tải trong 30 giây đầu (DevTools Network); LCP `/` và `/cars/[slug]` trên mobile; thử Chrome, Edge, Firefox trên Windows và WebKit của Playwright thay cho Safari (chủ dự án không có máy Mac; ghi rõ đây là thay thế).

## 6. Quyết định của Claude (bạn kiểm lại khi đọc)

1. Đổi URL bằng `history.pushState`, không dùng intercepting route (4.2).
2. Không dùng HDRI tải về; ánh sáng bằng Lightformer bake một lần (nhẹ hơn cả "HDRI nhẹ" mà SRS gợi ý).
3. Hai mức chất lượng thay vì nhiều nấc; chỉ hạ, không tự nâng lại trong một phiên (tránh nhấp nháy).
4. Bảng thông tin GĐ3 chỉ có "Xem chi tiết" và "Yêu thích"; các nút khác thêm ở GĐ4/5.
5. Thêm trình xem 3D trên trang chi tiết và xem trước trong admin vào GĐ3 vì GĐ2 đã hẹn, và dùng lại gần hết mã của sảnh. Nếu cần cắt bớt thì đây là phần cắt đầu tiên.
6. Xe publish nhưng chưa có slot thì không vào sảnh 3D.
7. Đổi toạ độ seed thành vòng cung.

8. **Lưới 2D trên `/`** chỉ gồm xe có trong sảnh (có slot), kèm liên kết "Xem tất cả xe" tới `/cars`. Máy yếu vẫn tới được mọi xe qua liên kết này.
9. **Trạng thái khi vào sảnh**: camera ở toàn cảnh, không xe nào được chọn; xe ở giữa (chỉ số `floor(n/2)` theo thứ tự `pos_x`) là xe "đang focus" để ←/→ có điểm bắt đầu và để bộ tải ưu tiên. Thanh tiến độ của màn tải theo xe này; `data-lobby-ready` bật khi xe này đã `ready` (hoặc `error`).
10. **Thứ tự tải và trần 15 MB**: lúc đầu chỉ tải xe đang focus; hai xe kề tải khi trình duyệt rảnh sau khi xe đầu xong; các xe khác chỉ tải khi camera tới gần hoặc được chọn. Bộ tải tự giữ trần: tổng byte GLB tải "tự động" (không do khách chọn) trong phiên không vượt 12 MB, để cùng gói JS vẫn dưới 15 MB. Xe khách chủ động chọn hoặc đang đứng cạnh thì luôn tải. Cập nhật 2026-12-30: trên máy tính trần là 45 MB, vì sảnh đủ 12 xe cần khoảng 31 MB; điện thoại vẫn 12 MB. G3 đo trong 30 giây đầu không thao tác.
11. **Yêu thích trong bảng**: trang `/` có thêm một lỗ động (trong `<Suspense>`) đọc danh sách id xe yêu thích của người đang đăng nhập (như trang chi tiết), truyền vào đảo sảnh; `FavoriteButton` nhận `next` là đường dẫn trang chi tiết của xe. Khách chưa đăng nhập bấm tim thì sang đăng nhập rồi về trang chi tiết xe đó; chấp nhận được. Sau khi bấm, `refresh()` của Server Action giữ nguyên trạng thái client nên canvas không bị dựng lại (E2E kiểm).
12. **Đổi ngôn ngữ/tiền tệ khi bảng đang mở**: URL lúc đó là trang của xe, nên đổi ngôn ngữ đưa sang trang chi tiết của xe ở ngôn ngữ kia; đúng với URL và chấp nhận được. Đổi tiền tệ (cookie + refresh) giữ nguyên canvas và GLB đã tải, chỉ nhãn giá đổi; E2E kịch bản 1 kiểm điều này ở trạng thái bảng đóng.
13. **E2E kịch bản 9** chạy như E2E GĐ2: Supabase local trên CI, upload `tests/fixtures/glb/ok.glb` đã có trong repo.

## 7. Còn để người làm tự quyết

Thông số cụ thể của ánh sáng, màu sàn, độ mờ sương, đường cong chuyển động camera; tên tệp và cách chia thành phần trong `src/components/lobby/`; dùng `useGLTF` hay bộ tải riêng (5.5) miễn có tiến độ từng xe và giải phóng được; ngưỡng chính xác của `PerformanceMonitor`.
