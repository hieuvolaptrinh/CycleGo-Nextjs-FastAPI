# AI và kho tri thức CycleGo

## Cấu hình và kiến trúc

Luồng xử lý: `api/v1/endpoints/rag.py` → `services/rag_service.py` → repository;
`clients/workers_ai.py` là client Cloudflare dùng lại được. Model/schema nằm trong
`model/{rag,ai}.py` và `schema/rag_schema.py`; container đăng ký đầy đủ DI.
Không còn module `app/rag` hay SDK Gemini trong runtime.

Tiến trình nhận `CLOUDFLARE_API_TOKEN` và `CLOUDFLARE_ACCOUNT_ID` từ môi trường.
Chấp nhận tên tương thích `CLOUDFARE_API_KEY` và `CLOUDFARE_ID`; tên chuẩn ưu tiên.
Không có API đọc/ghi khóa. Thiếu cấu hình trả 503, provider lỗi trả 502, hạn mức trả 429.
Không cần khóa thật khi chạy kiểm thử mock.

- Embedding: `@cf/baai/bge-m3`, đúng 1024 số hữu hạn, vector khác zero.
- Chat: `@cf/mistralai/mistral-small-3.1-24b-instruct`.
- Phân tích: `@cf/meta/llama-3.3-70b-instruct-fp8-fast`.
- Chỉ hai model chat trên được phép trong request/settings. Mặc định dùng
  `chat_model`; chat admin ở chế độ `deep` dùng `analysis_model` nếu chưa chọn model.
- [Tài liệu BGE-M3 của Cloudflare](https://developers.cloudflare.com/workers-ai/models/bge-m3/)
  xác nhận hỗ trợ endpoint tương thích `/v1/embeddings` đang dùng trong client.

## Hợp đồng HTTP

Mọi đường dẫn dưới đây tương đối với `/api/v1`. Response thành công được middleware
bọc thành `{success,message,data,errors}`. Các route `/admin/*` yêu cầu JWT admin,
thiếu đăng nhập trả 401, tài khoản thường trả 403.

| Phương thức và đường dẫn | Nội dung |
| --- | --- |
| POST `/rag/chat` | `{question, history?}` → `{answer,sources,products}`; cho phép khách, JWT tùy chọn được kiểm tra khi có header |
| POST `/admin/ai/chat` | `{question,model?}` → `{answer,sources,products,metrics}` |
| GET `/admin/ai/models` | `{models:string[]}` |
| GET/PATCH `/admin/ai/settings` | `{chat_model,analysis_model,mode}`; PATCH cho phép gửi một phần; mode là `economy`, `balanced`, `deep` |
| GET `/admin/ai/usage` | `{requests,total_requests,provider_calls,elapsed_ms,daily:[{date,requests}]}`; thống kê các lượt chat thành công |
| POST `/admin/ai/test` | Không cần body → `{model,answer}` |
| GET/POST `/admin/rag/documents` | Danh sách / nạp `{title,source_type:text\|json,content}`; nạp cùng title thay bản cũ; POST trả 201 |
| GET/PUT/DELETE `/admin/rag/documents/{id}` | Đọc bản gốc / thay nội dung / xóa; PUT dùng cùng body nạp |
| GET `/admin/rag/documents/{id}/chunks` | `[{chunk_index,content}]`; không trả vector |
| POST `/admin/rag/sync` | `{updated,unchanged,removed}`; chỉ embed sản phẩm thay đổi hash |
| GET `/admin/rag/reindex/estimate` | `{documents,chunks,reused,to_embed,estimated_tokens}` cho toàn bộ phần còn lại |
| POST `/admin/rag/reindex?limit=10` | `{version,processed,ready}`; limit 1–100 tài liệu mỗi lần |
| POST `/admin/rag/reindex/switch` | `{active_version}`; trả 409 nếu chỉ mục chưa hoàn tất |
| POST `/admin/rag/reindex/rollback` | `{active_version}`; quay về phiên bản trước |
| GET `/admin/rag/history` | 100 sự kiện gần nhất, không lưu câu hỏi/đáp án hay PII |
| POST `/admin/rag/search` | `{question}` → `{topic,sources}`; không gọi chat model |
| POST `/admin/rag/playground` | Cùng body và response với admin AI chat |

Source gồm `document_id,title,chunk_index,content,similarity`. Product gồm
`variant_id,name,slug,sku,size,color,options,color_hex,unit_price_minor,available_quantity,image_url`.
Khi model sản phẩm của nhánh tích hợp có `options`/`color_hex`, repository lấy trực tiếp;
trên schema cũ, options được dựng từ `Size` và `Màu sắc`, color_hex là null.
Các trục options tùy ý được đưa vào tài liệu đồng bộ. Không thay đổi model catalog ở nhánh này.

Đã đối chiếu `fe/lib/api/admin-ai.ts`, `fe/lib/admin-ai.ts` và `fe/lib/api/rag.ts`
tại `f9be09f`. Frontend hỗ trợ payload usage trên nhưng chưa có số token/chi phí/
phân bổ model; backend không bịa các số này. API dashboard analytics và product editor
thuộc nhánh commerce, không được triển khai lại trong nhánh AI.

## Chọn chủ đề và giới hạn dữ liệu

Phân loại từ khóa tiếng Việt có/không dấu trước khi embedding. Giá/tồn kho đọc
trực tiếp catalog; đơn hàng lọc bằng user ID từ JWT; VIP dùng service hiện có.
Doanh thu, top SKU, nhập bổ sung chỉ dành cho admin, dùng SQL định sẵn, không
nhận SQL từ model. Doanh thu so sánh hai khoảng 30 ngày; SKU tính 30 ngày gần nhất,
loại đơn hủy và chưa thanh toán. Nhập bổ sung = `ceil(quantity_30d * 14 / 30) - available`,
chỉ trả các SKU hoạt động có thiếu hụt. `available = on_hand - reserved`.

Budget chunk/SKU lần lượt là 2/3, 3/6, 6/12. Tìm vector lọc chủ đề trước khi giới hạn
kết quả. Câu hỏi gửi provider được dựng lại từ từ vựng công khai và định danh catalog;
không gửi nguyên văn câu hỏi, đơn hàng, VIP hoặc số liệu kinh doanh. Tài liệu công khai
được kiểm tra email, điện thoại và các nhãn PII trước khi embedding và trước khi chat.
Đây là kiểm tra theo mẫu; người quản trị vẫn phải biên tập tài liệu công khai để loại PII
không có nhãn. Cache LRU chỉ chứa embedding truy vấn công khai, tối đa 128 mục mỗi process;
khách đã đăng nhập và admin không dùng cache. Giá/tồn kho luôn đọc mới, không cache đáp án.

Metrics admin: `topic,chunks,skus,provider_calls,cache_hit,elapsed_ms`. Sự kiện lưu
CRUD tài liệu, settings, sync, reindex/switch/rollback, search, provider test và chat.
Lỗi provider không được tính là lượt chat thành công trong usage.

## Nâng cấp chỉ mục

Migration `c808ac001024` nối `b521ca7ce110`; tạo bảng BGE song song, giữ nguyên bản gốc
và bảng vector cũ. Có tài liệu cũ thì active=0, tìm đoạn cũ bằng xếp hạng từ khóa
PostgreSQL trong thời gian rebuild; không gửi vector mới vào cột vector cũ.

Migration `cg25chunks01` tính SHA-256 trên tiêu đề, ký tự xuống dòng và nội dung từng đoạn.
Chỉ dùng lại vector có cùng hash và model. Bản cũ thiếu thông tin xác thực đầu vào
được đánh dấu `unknown`. Ước tính mỗi đầu vào mới duy nhất bằng số byte UTF-8
chia 3 làm tròn lên, cộng 2 token đặc biệt. Việc tính này không gọi Cloudflare.

Khi admin lưu sản phẩm hoặc biến thể, tác vụ nền đồng bộ riêng sản phẩm đang bán.
Giá và tồn kho được đọc trực tiếp. Nút đồng bộ sản phẩm vẫn cho phép quét ngay.

### Hội thoại tư vấn mua xe

Cửa hàng gửi tối đa 6 lượt thành công gần nhất trong `history`. Mỗi lượt có
`question` và `variant_ids` (tối đa 12 ID thẻ sản phẩm). Không cần gửi câu trả lời,
giá hoặc tồn kho. Nút “Hội thoại mới”, thay đổi phiên đăng nhập và tải lại trang
sẽ xóa ngữ cảnh lưu trong bộ nhớ giao diện.

Backend nhận diện các câu trả lời ngắn về loại xe, ngân sách theo triệu đồng,
cỡ và màu. Giá và tồn kho của thẻ đã chọn được truy vấn lại. Nếu có nhiều mẫu,
khách có thể trả lời bằng SKU. Các lượt hỏi chính sách, đơn hàng, VIP và dữ liệu
quản trị tách khỏi tư vấn mua xe. Lịch sử thô không được đưa vào prompt Workers AI.

### Đồng bộ tự động

Dịch vụ Compose `rag-scheduler` chạy `python -m app.rag_scheduler` sau khi backend
sẵn sàng. Mỗi lượt quét toàn bộ danh mục, xóa tài liệu catalog không còn sản phẩm
hoặc biến thể đang bán và so sánh hash. Chỉ nội dung mới hoặc thay đổi cần cập nhật.
Tài liệu nhập tay được giữ nguyên. Scheduler chạy ngay khi khởi động rồi chờ
giữa các lượt. Khóa PostgreSQL ngăn hai scheduler quét cùng lúc.

Cấu hình trong `be/.env` với các giá trị mặc định sau.

```dotenv
RAG_AUTO_SYNC_ENABLED=true
RAG_SYNC_INTERVAL_MINUTES=15
RAG_SYNC_BATCH_SIZE=20
```

Mỗi lượt thử tối đa 20 sản phẩm cần cập nhật, luân phiên theo ID. Sản phẩm lỗi
vẫn nằm trong danh sách chờ của lần quét sau. Khi có nhiều thay đổi, có thể cần
nhiều lượt để xử lý hết. Xem sự kiện `sync_failed` và log của dịch vụ để theo dõi.
Đặt `RAG_AUTO_SYNC_ENABLED=false` để dịch vụ ở trạng thái chờ. Tác vụ khi admin
lưu và nút đồng bộ thủ công vẫn hoạt động.

Từ thư mục gốc, áp dụng cấu hình và kiểm tra log bằng các lệnh sau.

```sh
docker compose --env-file be/.env up -d --build rag-scheduler
docker compose --env-file be/.env logs --tail=50 rag-scheduler
```

1. Chạy migration trên môi trường được phép.
2. Gọi reindex nhiều lần đến `ready=true`. Mỗi tài liệu là một checkpoint độc lập;
   lỗi provider giữ checkpoint đã hoàn tất để lần sau tiếp tục.
3. Gọi switch. Kiểm tra hash nguồn và số chunk của từng bản gốc trước khi đổi con trỏ
   trong transaction khóa state. Tài liệu thay đổi trong lúc rebuild phải được xử lý lại.
4. Gọi rollback nếu cần. Các lần chỉnh tài liệu được đồng bộ vào active và previous;
   xóa cascade mọi phiên bản, tránh phục hồi nội dung đã bị xóa khi rollback.

Rebuild tạo phiên bản song song với phiên bản phục vụ, xử lý từng batch trong request;
chưa có hàng đợi background. Các phiên bản cũ không tự dọn. Cần đo dung lượng và hiệu năng
PostgreSQL trước khi nạp dữ liệu lớn. Không có tuyên bố đã kiểm chứng concurrency trên DB thật.

## Kiểm thử và giới hạn

Từ `be/`, với requirements đã cài:

```text
python -m pytest tests/integration_tests/test_workers_ai.py tests/integration_tests/test_rag.py -q
python -m alembic heads
python -m alembic upgrade b521ca7ce110:c808ac001024 --sql
```

Các kiểm thử mới dùng SQLite trong bộ nhớ và mock HTTP Cloudflare: phân quyền, scope user,
thống kê paid/30 ngày, budget/cache, từ chối PII có mẫu, sync tăng dần, resume/switch/rollback,
settings/model allowlist và lỗi provider. Hai ca RAG PostgreSQL cần DB test riêng và được
bỏ qua nếu DB_NAME không chứa `test`; chưa chạy provider hoặc PostgreSQL thật trong phiên này.

Module hóa đơn cũ đã bỏ Gemini và bỏ log OCR nguyên văn, dùng parser nhãn cục bộ để
không gửi hóa đơn ra ngoài. Parser chỉ đọc các nhãn hỗ trợ, không thay thế khả năng suy luận
hóa đơn tự do; router hóa đơn cũ hiện không đăng ký trong API v1.
