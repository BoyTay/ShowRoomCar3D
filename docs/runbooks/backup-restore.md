# Sao lưu, khôi phục và triển khai migration

## Secret và biến cần tạo trên GitHub

**Repository secrets** (Settings → Secrets and variables → Actions):

| Tên | Dùng ở | Ghi chú |
| --- | --- | --- |
| `DEMO_DB_URL` | backup | Chuỗi **Session pooler** (IPv4) của project demo, dạng `postgresql://postgres.<ref>:<mật khẩu>@aws-0-<vùng>.pooler.supabase.com:5432/postgres`. Runner GitHub không có IPv6 nên không dùng được chuỗi kết nối trực tiếp. |
| `BACKUP_PASSPHRASE` | backup, restore-drill | Chuỗi ngẫu nhiên dài (≥ 32 ký tự). **Lưu thêm một bản trong trình quản lý mật khẩu**: mất chuỗi này là mất mọi bản sao lưu. |
| `CRON_SECRET` | keepalive, exchange-rates | Trùng với biến `CRON_SECRET` trên Vercel (≥ 16 ký tự). |

**Repository variables**: `DEMO_SITE_URL` (ví dụ `https://showroom-demo.vercel.app`, không có `/` cuối), `DEV_SUPABASE_URL`, `DEV_PUBLISHABLE_KEY` (khoá publishable, công khai được; đặt là variable hay secret đều được).

**Environments** `dev` và `demo` (Settings → Environments), mỗi cái có:

- secret `SUPABASE_ACCESS_TOKEN`: **token cá nhân có phạm vi**, chỉ 2 project này, quyền `database_write`, `projects_read`, `database_pooling_config_read`. Không dùng token cổ điển (có toàn quyền tài khoản).
- secret `SUPABASE_DB_PASSWORD`: mật khẩu database của project đó.
- variable `SUPABASE_PROJECT_REF`: mã project (20 chữ thường).
- `demo` bật **Required reviewers** (chính bạn), để không ai đẩy migration lên demo mà chưa duyệt.

## Các workflow

| Workflow | Khi chạy | Làm gì |
| --- | --- | --- |
| `keepalive.yml` | 02:17 UTC hằng ngày + chạy tay | Gọi `POST /api/cron/keepalive` của demo và đọc REST của dev, để project Free không bị tạm dừng sau 7 ngày. Lỗi thì run đỏ và GitHub gửi email. |
| `exchange-rates.yml` | 00:40 UTC hằng ngày + chạy tay | Gọi `POST /api/cron/exchange-rates` của demo: lấy tỷ giá từ open.er-api.com và ghi mỗi ngoại tệ trong `display_currencies` một dòng vào `exchange_rates`. Lỗi nguồn (502) hoặc lỗi ghi (503) thì run đỏ; tỷ giá cũ hơn 72 giờ sẽ không hiển thị. |
| `backup.yml` | 02:43 giờ Việt Nam hằng ngày + chạy tay | `supabase db dump` roles, schema, data (`public`, `auth`) → `tar.gz` → mã hoá GPG AES256 → `encrypt-check.sh` → artifact `db-backup-<ngày>`, giữ 14 ngày. |
| `restore-drill.yml` | Chạy tay, mỗi quý | Tải bản sao lưu mới nhất, giải mã, khôi phục vào một stack Supabase trống ngay trên runner, kiểm `cars > 0` và đủ 22 bảng `public`. Không chạm project nào. |
| `db-deploy.yml` | Chạy tay, chọn `dev` hoặc `demo` | `supabase link` rồi `supabase db push --remote` (in trước danh sách migration bằng `--dry-run`). |

## Thử khôi phục mỗi quý (NFR-08)

Đầu mỗi quý (tháng 1, 4, 7, 10): Actions → **Restore drill** → Run workflow. Ghi kết quả (ngày, run ID, số xe, số bảng) vào cuối tệp này. Nếu đỏ, sửa ngay vì bản sao lưu không khôi phục được thì coi như không có.

## Khôi phục tay lên project dev

Chỉ làm khi cần dữ liệu thật để điều tra; **không bao giờ khôi phục đè lên demo** khi chưa có bản sao lưu mới hơn.

1. Tải artifact `db-backup-<ngày>` từ run Backup, giải nén zip ra `db-<ngày>.tar.gz.gpg`.
2. Giải mã và bung:
   ```bash
   gpg --batch --pinentry-mode loopback --passphrase "<BACKUP_PASSPHRASE>" -o backup.tar.gz -d db-<ngày>.tar.gz.gpg
   mkdir restore && tar xzf backup.tar.gz -C restore
   ```
3. Project đích phải **trống** (mới tạo, hoặc reset trong Dashboard → Database → Reset). Lấy chuỗi Session pooler của nó.
4. Nạp theo thứ tự trong một giao dịch:
   ```bash
   psql "<chuỗi kết nối dev>" -v ON_ERROR_STOP=1 --single-transaction \
     -c "SET session_replication_role = replica" \
     -f restore/roles.sql -f restore/schema.sql -f restore/data.sql
   ```
5. Đặt lại các khoá trên Vercel nếu project đích đổi. Xoá thư mục `restore` và tệp đã giải mã khi xong: chúng là dữ liệu cá nhân ở dạng rõ.

### Cách nhanh cho dev: workflow *Restore backup to dev*

Dev đã có schema từ migration nên chỉ cần nạp dữ liệu. Actions → **Restore backup to dev** → Run workflow: tải bản backup mới nhất, giải mã, lấy chuỗi Session pooler qua Management API, từ chối nếu dev đã có dữ liệu, rồi nạp `data.sql` và đếm lại. Muốn chạy lại thì reset dev trước (`npx supabase db reset --linked` sau khi link dev), vì workflow không ghi đè dữ liệu có sẵn.

## Giới hạn cần biết

- Bản sao lưu không có việc hẹn giờ của `pg_cron`. Sau khi khôi phục lên một project mới, chạy lại trong SQL Editor: `select cron.schedule('expire-orders', '* * * * *', 'select private.expire_orders()');`
- **Storage không nằm trong bản sao lưu.** pg_dump không chứa tệp, và bảng nội bộ của schema `storage` không khôi phục được bằng role `postgres`, nên data dump chỉ lấy `public` và `auth`. Ảnh đại diện (Task 13) mất được thì người dùng tải lại; sao lưu Storage làm ở Giai đoạn 2 khi có tệp GLB.
- **GitHub tắt workflow định kỳ sau 60 ngày repo không có hoạt động.** Khi đó keepalive, exchange-rates và backup ngừng chạy mà không báo. Cách bật lại: Actions → chọn workflow → **Enable workflow**, rồi Run workflow một lần. Đặt lịch nhắc 50 ngày nếu repo ít commit.
- Artifact chỉ giữ 14 ngày; muốn giữ lâu hơn thì tải về và cất nơi khác (vẫn ở dạng `.gpg`).

## Nhật ký thử khôi phục

| Ngày | Run | Kết quả |
| --- | --- | --- |
| 2026-12-09 | thử cục bộ (stack trống, bản dump local) | 5 xe, 22 bảng `public`, 5 người dùng |

> **`DEMO_DB_URL` phải là chuỗi Session pooler** (Dashboard → Connect → Session pooler, cổng 5432, host `aws-…pooler.supabase.com`). Chuỗi Direct connection dùng IPv6, runner GitHub không kết nối được (`Network is unreachable`).
