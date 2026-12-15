# CycleGo — Xoay vòng khóa và bí mật

| Mục | Giá trị |
| --- | --- |
| Áp dụng cho | Môi trường dev cục bộ, staging, production |
| Trạng thái | Quy trình bắt buộc |
| Cập nhật | 2026-01-15 |
| Liên quan | [`restore.md`](restore.md), [`PRD.md`](PRD.md) |

Mục tiêu: đổi một bí mật mà **không mất dữ liệu, không làm sập đăng nhập ngoài dự kiến**, và luôn
biết chắc bí mật cũ đã bị thu hồi.

---

## 1. Bí mật trong hệ thống

| Bí mật | Biến môi trường | Nơi đọc | Ảnh hưởng khi đổi |
| --- | --- | --- | --- |
| Khóa ký JWT | `SECRET_KEY` | `be/app/core/config.py` → `be/app/core/security.py` (HS256) | Toàn bộ token cũ mất hiệu lực, người dùng phải đăng nhập lại |
| Mật khẩu DB | `DB_PASSWORD` (kèm `DB_USER`, `DB_NAME`, `DB_HOST`, `DB_PORT`) | ghép thành `DATABASE_URI` | Backend và Adminer mất kết nối nếu lệch |
| Khóa MinIO | `MINIO_ACCESS_KEY`, `MINIO_SECRET_KEY` | `Configs` → `StorageService` | Không tải/đọc được ảnh đang lưu trên MinIO |
| Khóa Stripe | `STRIPE_SECRET_KEY` (CG-04) | cổng thanh toán `payment/gateway.py` | Không tạo được phiên thanh toán |
| Bí mật webhook | `STRIPE_WEBHOOK_SECRET` (CG-04) | xác minh chữ ký webhook | Mọi webhook bị từ chối `400`, đơn không được chốt |
| Khóa Gemini (di sản) | `GEMINI_API_KEY` | `services/gemini_service.py` | Chỉ ảnh hưởng module OCR/RAG cũ |
| Bí mật CI/CD | `HOST`, `USERNAME`, `PASSWORD`, `PORT` (GitHub Actions secrets) | `.github/workflows/main.yml` | Pipeline không deploy được |

Nơi lưu hợp lệ: `be/.env` cho môi trường chạy (đã bị ignore: `.env`, `.env.*`, ngoại lệ
`!.env.example`), secret store của nền tảng CI cho pipeline. **Không** lưu trong mã nguồn, trong
`docker-compose.yml`, trong tài liệu, trong ảnh chụp màn hình, hay trong lịch sử chat.

`be/.env.example` chỉ chứa tên biến và giá trị rỗng — mọi bí mật mới phải được thêm tên vào file này
trong cùng PR.

## 2. Nguyên tắc chung

1. **Một bí mật một nơi.** Không chép `SECRET_KEY` vào nhiều file `.env` khác nhau trên cùng máy.
2. **Sinh bằng công cụ ngẫu nhiên mạnh**, tối thiểu 32 byte:
   `openssl rand -hex 32` (64 ký tự hex) hoặc `openssl rand -base64 48`.
3. **Đổi theo thứ tự: phát hành mới → triển khai → xác minh → thu hồi cũ.** Không thu hồi trước khi
   xác minh, trừ khi nghi ngờ bị lộ (khi đó ưu tiên chặn thiệt hại).
4. **Ghi biên bản** vào mục 7 cho mọi lần đổi: ai đổi, khi nào, vì sao, đã xác minh bằng gì.
5. **Thời điểm xoay:** định kỳ 90 ngày với khóa Stripe/MinIO; ngay lập tức khi có người rời nhóm,
   khi nghi lộ, khi máy dev bị mất/đổi chủ, hoặc sau khi dán nhầm bí thật vào chỗ công khai.

## 3. `SECRET_KEY` (JWT)

Đặc điểm quan trọng: `security.py` dùng HS256 với **một khóa duy nhất**, không có `kid`, không có
danh sách khóa. Vì vậy **không thể xoay mà không đăng xuất toàn bộ người dùng**. Hãy coi đây là thao
tác bảo trì có thông báo.

Thời lượng token hiện tại: `ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24 * 180` (180 ngày). Nghĩa là token
bị lộ sẽ sống rất lâu — đây là lý do chính để xoay khóa định kỳ.

### Quy trình

```bash
# 1. Sinh khóa mới, lưu tạm ở nơi an toàn (không dán vào chat/PR)
openssl rand -hex 32

# 2. Cập nhật be/.env
#    SECRET_KEY=<khóa mới>

# 3. Khởi động lại backend
docker compose --env-file be/.env -f be/database/docker-compose.yml restart postgres   # nếu chỉ dùng DB
# hoặc, với backend chạy bằng uvicorn:
#   dừng tiến trình, chạy lại: uvicorn app.main:app --host 0.0.0.0 --port 8000

# 4. Xác minh
curl -s -X POST http://127.0.0.1:8000/api/v1/auth/sign-in \
  -H 'Content-Type: application/json' \
  -d '{"email":"<tài khoản thử>","password":"<mật khẩu>"}'
```

Xác minh đạt khi: đăng nhập trả token mới **và** `GET /api/v1/auth/me` với token đó trả `200`.
Token phát hành trước khi đổi phải trả `401` (đây là kết quả mong đợi, không phải lỗi).

Lưu ý: `SECRET_KEY` mặc định là chuỗi rỗng. Hãy thêm kiểm tra lúc khởi động (đề xuất, chưa có):
từ chối chạy nếu `SECRET_KEY` rỗng và `ENV != "dev"`.

### Hướng cải tiến (ghi vào backlog)

Hỗ trợ xoay không downtime: đọc danh sách khóa `SECRET_KEYS` + `kid` trong header, ký bằng khóa mới
nhưng vẫn chấp nhận khóa cũ trong một chu kỳ, sau đó bỏ khóa cũ. Chỉ làm khi cần.

## 4. `DB_PASSWORD`

Cạm bẫy: `POSTGRES_PASSWORD` của image `postgres` **chỉ có tác dụng lần đầu khởi tạo volume**. Đổi
biến này trên volume đã tồn tại **không** đổi mật khẩu thật. Phải đổi trong PostgreSQL.

```bash
# 1. Đổi mật khẩu trong PostgreSQL (container tên "db")
docker exec -it db psql -U cyclego -d cyclego -c \
  "ALTER USER cyclego WITH PASSWORD '<mật-khẩu-mới>';"

# 2. Cập nhật be/.env
#    DB_PASSWORD=<mật-khẩu-mới>

# 3. Khởi động lại backend và Adminer
docker compose --env-file be/.env -f be/database/docker-compose.yml up -d --wait postgres adminer

# 4. Xác minh kết nối qua ứng dụng, không chỉ qua psql
cd be && python -m alembic current        # phải in ra revision hiện tại, không lỗi xác thực
curl -s http://127.0.0.1:8000/api/v1/products?page_size=1
```

Nếu đổi `DB_USER`/`DB_NAME` thì đó là thao tác nặng hơn: tạo role/database mới, chuyển dữ liệu bằng
`pg_dump | pg_restore`, rồi mới đổi `.env` — coi như một lần [`restore.md`](restore.md) có kiểm chứng.

Adminer đăng nhập bằng chính bộ `DB_USER`/`DB_PASSWORD`/`DB_NAME`, nên lỗi "mật khẩu sai" ở Adminer
sau khi xoay là dấu hiệu `.env` chưa được nạp lại.

## 5. MinIO (`MINIO_ACCESS_KEY` / `MINIO_SECRET_KEY`)

Giá trị mặc định hiện tại là `minioadmin` — **không dùng ở production**.

```bash
# 1. Tạo access key mới (giữ key cũ trong lúc chuyển)
docker exec -it minio mc alias set local http://127.0.0.1:9000 minioadmin minioadmin
docker exec -it minio mc admin user add local cyclego-app '<secret-mới>'
docker exec -it minio mc admin policy attach local readwrite --user cyclego-app

# 2. Cập nhật be/.env
#    MINIO_ACCESS_KEY=cyclego-app
#    MINIO_SECRET_KEY=<secret-mới>

# 3. Khởi động lại backend, sau đó xác minh bằng một lần upload/đọc file thật

# 4. Thu hồi key cũ
docker exec -it minio mc admin user remove local minioadmin
```

Kiểm tra thêm `MINIO_BUCKET` và `MINIO_PUBLIC_URL`: nếu URL công khai đổi miền, ảnh cũ trong DB vẫn
trỏ URL cũ — phải cập nhật dữ liệu hoặc giữ miền cũ làm alias.

## 6. Stripe (khi CG-04 hoàn thành)

| Khóa | Cách xoay | Cửa sổ rủi ro |
| --- | --- | --- |
| `STRIPE_SECRET_KEY` | Tạo key mới trong Dashboard → cập nhật `.env` → restart backend → xác minh tạo phiên → thu hồi key cũ | Trong lúc chuyển, phiên đang mở bằng key cũ vẫn hợp lệ; không cần dừng bán |
| `STRIPE_WEBHOOK_SECRET` | Tạo endpoint mới trong Dashboard trỏ cùng URL → deploy secret mới → xác minh một sự kiện thử → xóa endpoint cũ | Nếu deploy trước khi tạo endpoint mới, mọi webhook bị `400` và đơn kẹt `pending_payment` |

Với webhook, thứ tự an toàn là **hai endpoint song song**: Stripe gửi sự kiện tới cả hai, backend chỉ
xác minh được một cái, cái còn lại ghi `payment_events` với `needs_review` — chấp nhận được trong một
cửa sổ ngắn, sau đó xóa endpoint cũ. Nếu đã lỡ làm webhook hỏng: xem mục 8 (đối soát).

Khóa test và live tách biệt tuyệt đối; không dùng khóa live trên máy dev, không dán khóa vào `.env.example`.

## 7. Biên bản xoay khóa (mẫu)

| Ngày | Bí mật | Người thực hiện | Lý do | Xác minh | Đã thu hồi cũ |
| --- | --- | --- | --- | --- | --- |
| 2026-01-15 | `SECRET_KEY` | | định kỳ | đăng nhập + `/auth/me` 200 | có |

Lưu biên bản ở nơi nhóm truy cập được (không chứa giá trị khóa, chỉ chứa sự kiện).

## 8. Xử lý khi nghi bị lộ

1. **Chặn thiệt hại trước:** thu hồi ngay bí mật bị lộ ở nhà cung cấp (Stripe dashboard, MinIO,
   Postgres), kể cả khi chưa có khóa thay thế — hệ thống hỏng còn hơn bị dùng tiếp.
2. Phát hành bí mật mới, cập nhật `.env`, khởi động lại, xác minh như các mục trên.
3. `SECRET_KEY` bị lộ: coi như mọi token đã phát hành đều bị chiếm. Đổi khóa, sau đó rà
   `orders`/`payments` trong khoảng thời gian nghi ngờ.
4. `STRIPE_SECRET_KEY` hoặc webhook secret bị lộ: kiểm tra Dashboard > Events trong khoảng nghi ngờ,
   đối chiếu với bảng `payments`; sự kiện lạ ghi `needs_review` và xử lý tay.
5. Rà lại nơi đã lộ (commit, log CI, ảnh chụp, chat) và xóa; nếu đã vào git history thì phải coi bí
   mật đó là vĩnh viễn công khai.
6. Ghi biên bản mục 7 và một dòng trong PRD/nhật ký vận hành nếu ảnh hưởng người dùng.

## 9. Checklist nhanh

- [ ] Giá trị mới sinh bằng `openssl rand`, ≥ 32 byte, không tái sử dụng từ hệ thống khác.
- [ ] Chỉ cập nhật trong `be/.env` (và secret store CI nếu liên quan), không nơi nào khác.
- [ ] Đã khởi động lại đúng tiến trình đọc biến đó (backend, Adminer, worker).
- [ ] Đã xác minh bằng một lời gọi thật qua ứng dụng, không chỉ bằng biến môi trường.
- [ ] Đã thu hồi bí mật cũ ở nhà cung cấp.
- [ ] Đã ghi biên bản; đã nêu ảnh hưởng người dùng (đăng xuất, gián đoạn thanh toán).
