# Showroom 3D

Website showroom siêu xe 3D: xem xe, cấu hình, đặt lịch lái thử và đặt cọc. Next.js 16 + Supabase, giao diện tiếng Việt và tiếng Anh.

Kế hoạch: [`docs/superpowers/plans/2026-12-09-phase-1-nen-mong.md`](docs/superpowers/plans/2026-12-09-phase-1-nen-mong.md) (Giai đoạn 1 – Nền móng, xong) · [`docs/superpowers/plans/2026-12-20-phase-2-danh-muc-xe.md`](docs/superpowers/plans/2026-12-20-phase-2-danh-muc-xe.md) (Giai đoạn 2 – Danh mục xe, thiết kế ở [`docs/superpowers/specs/2026-12-20-phase-2-danh-muc-xe-design.md`](docs/superpowers/specs/2026-12-20-phase-2-danh-muc-xe-design.md)).

## Chạy trên máy

Cần Node 24 và Docker Desktop đang chạy.

```bash
npm ci
cp .env.example .env.local      # rồi điền khoá từ `npx supabase status`
npm run db:start                # Supabase local: Postgres, Auth, Storage, Mailpit
npm run dev                     # http://localhost:3000
```

Tài khoản thử (chỉ local và CI, mật khẩu `Showroom!Test2026`): `admin@showroom.test`, `staff@showroom.test`, `khach.a@showroom.test`, `khach.b@showroom.test`. Email xác minh và đặt lại mật khẩu xem ở Mailpit: http://127.0.0.1:54324.

## Lệnh

| Lệnh | Làm gì |
| --- | --- |
| `npm run typecheck` / `lint` / `format:check` | kiểm tra tĩnh |
| `npm test` | unit test (Vitest) |
| `npm run db:reset` | dựng lại DB local từ migration + seed |
| `npm run db:test` | test RLS và schema (pgTAP) |
| `npm run db:types` / `db:types:check` | sinh / kiểm `src/types/database.ts` |
| `npm run build && npm run e2e` | E2E (Playwright) trên bản build |
| `npm run check:bundle` | quét bí mật trong bundle trình duyệt (sau build) |
| `npm run glb:fixtures` | sinh lại tệp mẫu GLB và ảnh cho unit test (`tests/fixtures`) |
| `npm run glb:optimize -- <vào> <ra.glb> [--map …] [--list]` | chuẩn hoá mô hình GLB (xem runbook GLB) |

## Tài liệu vận hành

- [Môi trường và biến](docs/runbooks/environments.md)
- [Sao lưu, khôi phục, triển khai migration](docs/runbooks/backup-restore.md)
- [Chuẩn hoá mô hình GLB](docs/runbooks/glb-pipeline.md)
- [Giấy phép và ghi nguồn nội dung](docs/runbooks/content-licensing.md)
- [Quyết định: nguồn schema](docs/decisions/0001-schema-source.md)

## Nghiệm thu cổng G1

| Tiêu chí | Cách kiểm | Kết quả |
| --- | --- | --- |
| 100% bảng bật RLS, 0 lỗi pgTAP | job `database` của CI (`supabase/tests/00_rls_coverage.test.sql` + 6 tệp khác) | Local: 97/97. CI xanh trên [PR 1](https://github.com/BoyTay/ShowRoomCar3D/pull/1). Migration đã chạy trên dev và demo. |
| Đăng ký, xác minh email, đăng nhập (cả Google) chạy trên demo | làm tay trên URL demo | Local: luồng email đã chạy (E2E + tay). Demo (2026-12-12): đăng ký và xác minh email qua Gmail SMTP, đăng nhập Google đều chạy. |
| Khôi phục được một bản pg_dump lên project dev | `restore-drill.yml`, rồi khôi phục tay theo runbook | Local: 5 xe, 22 bảng, 5 người dùng. Hosted: backup demo mã hoá và khôi phục thử xanh, 5 xe, 22 bảng ([run 48351634055](https://github.com/BoyTay/ShowRoomCar3D/actions/runs/48351634055)). |
| Không có secret key trong bundle trình duyệt | bước `check-client-bundle` trong job `quality` | Local và CI: sạch (đã thử cài khoá giả để chắc bộ quét bắt được). |
