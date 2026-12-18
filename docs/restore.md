# CycleGo — Sao lưu và phục hồi

| Mục | Giá trị |
| --- | --- |
| Áp dụng cho | PostgreSQL 16 (container `db`), MinIO (container `minio`), `be/.env` |
| Trạng thái | Runbook vận hành |
| Phụ trách | Võ Nguyễn Đại Hiếu `HI01`–`HI03`, `HI09` (môi trường demo); Hồ Hữu Huy `HH02` (migration, seed) |
| Cập nhật | 15/12/2026 |
| Liên quan | [`key-rotation.md`](key-rotation.md), [`PRD.md`](PRD.md) |

Nguyên tắc: **dựng lại được từ ba thứ — mã nguồn trên git, bản dump database, và bí mật trong secret
store.** Mọi thứ khác (volume, container, ảnh seed) đều tái tạo được.

---

## 1. Thành phần và mục tiêu phục hồi

| Thành phần | Vị trí | Mất thì sao | Tái tạo được? |
| --- | --- | --- | --- |
| Mã nguồn, migration | git (`main`) | không chạy được | có, từ remote |
| Dữ liệu nghiệp vụ | volume `postgres_data` | mất đơn, tồn kho, tài khoản | **chỉ từ bản dump** |
| Ảnh trên MinIO | volume `minio_data` | mất ảnh người dùng tải lên | chỉ từ bản sao volume |
| Ảnh seed | nhúng base64 trong `be/app/seed_shop.py` | không mất | có, chạy lại seed |
| Chỉ mục chatbot | bảng `rag_documents` (nhánh RAG) | chatbot không trả lời được | có, nạp lại từ bộ tài liệu nguồn |
| Tài khoản mẫu | `users` + seed | không đăng nhập được | có, chạy lại seed hoặc tạo tay |
| Ưu đãi mẫu | `vip_tiers`, `promotions`, `promotion_products` + seed | không có ưu đãi để thử Checkout | có, chạy lại seed (không nhân đôi) |
| Hộp thư thử | Mailtrap (bên ngoài) | không xem lại được thư cũ | không, chỉ ảnh hưởng minh chứng |
| Bí mật | `be/.env` + secret store | không kết nối DB/Stripe được | có, từ secret store |
| Cấu hình hạ tầng | `docker-compose.yml`, `nginx/nginx.conf` | không dựng được | có, từ git |

Mục tiêu đề xuất: **RPO ≤ 24 giờ** (dump hằng ngày), **RTO ≤ 2 giờ** (dựng lại + restore + kiểm chứng).
Trong tuần demo (04–11/01/2027), hạ RPO xuống **≤ 2 giờ** và giữ một bản dump ngay trước buổi thuyết
trình để có thể quay lại trạng thái đã tập duyệt.
Nếu chấp nhận mất dữ liệu lớn hơn, phải ghi rõ trong biên bản vận hành.

## 2. Lịch sao lưu

| Việc | Tần suất | Giữ lại | Ghi chú |
| --- | --- | --- | --- |
| `pg_dump` định dạng custom | hằng ngày 02:00 | 14 bản | Bản dump là nguồn phục hồi chính |
| Snapshot volume `postgres_data` | hằng tuần | 4 bản | Phục hồi nhanh khi volume hỏng |
| `mc mirror` bucket MinIO | hằng ngày | 7 bản | Chỉ khi có ảnh người dùng tải lên |
| Bản sao `be/.env` | mỗi lần đổi bí mật | bản mới nhất | Lưu trong secret store, không lưu cạnh dump |

Quy tắc chung: **bản sao lưu phải nằm khác máy với database**, và **phải thử phục hồi định kỳ** —
bản dump chưa từng restore là bản dump chưa đáng tin.

## 3. Sao lưu

### 3.1 PostgreSQL

```bash
# Container database tên "db", DB/user lấy từ be/.env
set -a; . be/.env; set +a

docker exec -e PGPASSWORD="$DB_PASSWORD" db \
  pg_dump -U "$DB_USER" -d "$DB_NAME" -F c -f /tmp/cyclego.dump

docker cp db:/tmp/cyclego.dump "./backups/cyclego-$(date +%Y%m%d-%H%M).dump"

# Kiểm tra nhanh bản dump đọc được (liệt kê mục lục, không cần DB đích)
pg_restore --list "./backups/cyclego-$(date +%Y%m%d-%H%M).dump" | head
```

Biến thể văn bản (dễ đọc, dễ grep, chậm hơn): `pg_dump ... | gzip > cyclego-YYYYMMDD.sql.gz`.
Với dữ liệu lớn hơn vài trăm MB, dùng `-F d` (directory) và `pg_dump -j 2`.

### 3.2 MinIO

```bash
docker exec -it minio mc alias set local http://127.0.0.1:9000 "$MINIO_ACCESS_KEY" "$MINIO_SECRET_KEY"
docker exec -it minio mc mirror local/"$MINIO_BUCKET" /backup
docker cp minio:/backup "./backups/minio-$(date +%Y%m%d)"
```

Nếu v1 chỉ dùng ảnh seed (base64 trong mã), mục này chưa bắt buộc — ghi lại quyết định.

### 3.3 Bí mật và cấu hình

- `be/.env` không đưa vào git. Lưu bản sao trong secret store của nhóm, đặt tên kèm ngày.
- Danh sách biến tối thiểu để dựng lại: `DB_*`, `SECRET_KEY`, `MINIO_*`; thêm khi tính năng đã có:
  `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `GOOGLE_CLIENT_*`, `FACEBOOK_APP_*`, `MAIL_*`,
  `GEMINI_API_KEY`. Chi tiết xoay từng khóa: [`key-rotation.md`](key-rotation.md).
- Tài khoản demo (`admin` và `customer`) phải được ghi lại trong README/gói nộp, không chỉ nằm trong DB.
- `nginx/nginx.conf`, `docker-compose.yml`, `be/database/docker-compose.yml` nằm trong git — đủ.

## 4. Phục hồi

### Kịch bản A — container chết, volume còn nguyên

```bash
docker compose --env-file be/.env -f be/database/docker-compose.yml up -d --wait postgres adminer
cd be && python -m alembic current      # phải khớp head
```

Không restore gì. Kiểm chứng bằng `GET /api/v1/products` và số dòng `orders`.

### Kịch bản B — volume hỏng, có bản dump

```bash
# 1. Dừng mọi thứ đang ghi vào DB
docker compose --env-file be/.env -f be/database/docker-compose.yml stop postgres

# 2. Dựng lại volume rỗng (mất dữ liệu hiện tại — chỉ làm khi đã xác nhận)
docker compose --env-file be/.env -f be/database/docker-compose.yml up -d postgres
docker exec -e PGPASSWORD="$DB_PASSWORD" db psql -U "$DB_USER" -d postgres -c \
  "DROP DATABASE IF EXISTS \"$DB_NAME\";" 
docker exec -e PGPASSWORD="$DB_PASSWORD" db psql -U "$DB_USER" -d postgres -c \
  "CREATE DATABASE \"$DB_NAME\" OWNER \"$DB_USER\";"

# 3. Restore bản dump đã chọn
docker cp ./backups/cyclego-YYYYMMDD-HHMM.dump db:/tmp/restore.dump
docker exec -e PGPASSWORD="$DB_PASSWORD" db \
  pg_restore -U "$DB_USER" -d "$DB_NAME" --no-owner --no-privileges -j 2 /tmp/restore.dump

# 4. Đảm bảo schema đúng head sau restore (nếu bản dump cũ hơn mã hiện tại)
cd be && python -m alembic upgrade head
```

### Kịch bản C — máy mới, chỉ có git + dump

```bash
git clone <repo> && cd CycleGo-Nextjs-FastAPI

# 1. Khôi phục be/.env từ secret store, kiểm tra các biến bắt buộc:
#    DB_NAME DB_USER DB_PASSWORD DB_HOST DB_PORT SECRET_KEY
#    (và STRIPE_*, GOOGLE_*/FACEBOOK_*, MAIL_*, GEMINI_API_KEY khi đã có tính năng)

# 2. Dựng database + công cụ
docker compose --env-file be/.env -f be/database/docker-compose.yml up -d --wait postgres adminer

# 3. Môi trường Python
cd be && python -m venv .venv
.venv/bin/python -m pip install -r requirements.txt

# 4a. Có bản dump: restore như kịch bản B (bỏ bước drop nếu DB trống)
# 4b. Không có bản dump (chỉ cần dữ liệu demo):
.venv/bin/python -m alembic upgrade head
.venv/bin/python -m app.seed_shop

# 5. Nếu đã merge nhánh RAG: nạp lại chỉ mục chatbot từ bộ tài liệu nguồn
#    (chạy lại phải idempotent, không tạo bản ghi trùng)

# 6. Chạy backend, xác minh
.venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
curl -s http://127.0.0.1:8000/api/v1/products?page_size=12
```

### Kịch bản D — dữ liệu sai sau migration hoặc thao tác nhầm

1. Dừng backend (chặn ghi).
2. Dump hiện trạng trước khi sửa: `pg_dump` như mục 3.1, đặt tên `pre-fix-YYYYMMDD`.
3. Chọn bản dump gần nhất trước thời điểm sai → restore theo kịch bản B.
4. `alembic upgrade head` để đồng bộ schema với mã hiện tại.
5. Đối soát: so số dòng các bảng `orders`, `payments`, `inventory` giữa bản dump và dữ liệu đối tác.

Không dùng `alembic downgrade` trên production trừ khi revision đó đã được thử downgrade trên dữ liệu
thật — nhiều revision chỉ viết chiều `upgrade`.

## 5. Kiểm chứng sau phục hồi

Chạy lần lượt, dừng ở lỗi đầu tiên:

| # | Kiểm tra | Kỳ vọng |
| --- | --- | --- |
| 1 | `python -m alembic current` | in revision trùng head, không lỗi |
| 2 | `psql -c "\dt"` | đủ 20 bảng nghiệp vụ + bảng `alembic_version` |
| 3 | `SELECT count(*) FROM products;` | khớp dữ liệu mong đợi (seed: 2 sản phẩm, 3 SKU; `promotions` 3, `promotion_products` 3, `vip_tiers` 1) |
| 4 | `GET /api/v1/products?page_size=12` | `data.items` đúng số lượng, giá là số nguyên |
| 5 | `GET /api/v1/products/demo-trail-x1` | trả 2 SKU, `available_quantity` 1 và 0 |
| 6 | Đăng nhập một tài khoản có thật | `200`, gọi `/api/v1/auth/me` được |
| 7 | `SELECT status, count(*) FROM orders GROUP BY 1;` | khớp báo cáo trước sự cố |
| 8 | `SELECT count(*) FROM inventory_reservations WHERE status='held' AND expires_at <= now();` | chạy `python -m app.expire_inventory --limit 100` nếu > 0 |
| 9 | Đối chiếu `payments` với Stripe Dashboard | không có đơn đã trả tiền mà thiếu payment |
| 10 | Đăng nhập tài khoản `admin`, mở trang quản trị | thấy menu sản phẩm/kho/đơn/ưu đãi |
| 11 | `SELECT count(*) FROM rag_documents;` (nếu đã merge RAG) | khớp số tài liệu nguồn; hỏi thử một câu trong chat có câu trả lời kèm link sản phẩm |
| 12 | Đặt một đơn thử trên bản demo | Mailtrap nhận đúng **một** thư xác nhận |
| 13 | `cd be && python -m pytest tests -q` | xanh trên môi trường đã phục hồi |

Lưu ý số 8: sau khi phục hồi, các lượt giữ hàng tạo trước sự cố có thể đã quá hạn nhưng vẫn ở trạng
thái `held`. Chạy lệnh `expire` để nhả tồn, tránh việc SKU bị khóa vĩnh viễn.

## 6. Những điều tuyệt đối tránh

- Restore đè lên database đang phục vụ khách mà không dừng backend và không thông báo.
- Restore bản dump cũ hơn schema hiện tại rồi **không** chạy `alembic upgrade head`.
- Chỉnh tay bảng `inventory`/`inventory_reservations` để "sửa nhanh" — phải qua
  `InventoryService` hoặc lệnh `expire`, nếu không sẽ vi phạm ràng buộc `0 ≤ reserved ≤ on_hand`.
- Dùng bản dump chưa từng thử phục hồi làm phương án duy nhất.
- Lưu bản dump chứa dữ liệu khách ở nơi công khai (dump có thể chứa email, số điện thoại, địa chỉ).

## 7. Diễn tập và biên bản

Diễn tập mỗi quý một lần trên database tạm: restore bản dump mới nhất vào một database khác tên
(`cyclego_drill`), chạy mục 5, ghi thời gian hoàn thành. Không diễn tập trên database đang phục vụ.

Biên bản mẫu:

| Ngày | Sự cố | Bản dump dùng | Thời điểm bắt đầu → xong | Dữ liệu mất (nếu có) | Người thực hiện |
| --- | --- | --- | --- | --- | --- |
| | | | | | |

## 8. Checklist nhanh khi có sự cố

- [ ] Xác định mức độ: mất container / mất volume / mất máy / dữ liệu sai.
- [ ] Dừng ghi (backend, worker `expire`) trước khi thao tác trên dữ liệu.
- [ ] Dump hiện trạng trước khi sửa bất cứ thứ gì.
- [ ] Chọn kịch bản A/B/C/D ở mục 4 và làm đúng thứ tự.
- [ ] Chạy đủ 10 kiểm chứng ở mục 5.
- [ ] Chạy `python -m app.expire_inventory --limit 100` nếu còn lượt giữ quá hạn.
- [ ] Kiểm tra `SELECT count(*) FROM rag_documents;` nếu bản deploy có chatbot; nạp lại nếu thiếu.
- [ ] Kiểm tra tài khoản `admin` mở được trang quản trị trên bản phục hồi.
- [ ] Ghi biên bản mục 7, và ghi chú nguyên nhân để sửa gốc.
