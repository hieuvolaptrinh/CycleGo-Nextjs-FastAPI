# Bàn giao backend commerce — 31/12/2026

Nhánh `feat/CycleGo_01_Dynamic_Product_Schema`, worktree `commerce-01`, nền `96a5355`.
Đã đối chiếu frontend tại `f9be09f`; không sửa frontend, seed_shop.py hoặc fixture cart/order của nhánh tích hợp.

## Hợp đồng thực tế

Đường dẫn dưới đây tương đối với `/api/v1`. Các phản hồi đi qua envelope `{success,message,data,errors}`; dữ liệu mô tả là trường `data`. Mọi đường dẫn `/admin/*` yêu cầu admin (401 khi chưa đăng nhập, 403 với khách hàng).

| Đường dẫn | Dữ liệu |
| --- | --- |
| `GET /admin/products/{product_id}/editor` | Product phẳng, có các trường summary cũ, `category_id`, `brand_id`, `description`, `short_description`, `version`, `variants` |
| `POST /admin/products/with-variants` | Các trường tạo product cũ; giá cấp product có thể bỏ; `variants` bắt buộc, mỗi SKU có `sku,options,color_hex?,image_urls,unit_price_minor,on_hand,is_active`; `id` chỉ dùng khi sửa |
| `PATCH /admin/products/{product_id}/with-variants` | `version` bắt buộc; trường product tùy chọn; `variants` là danh sách upsert, SKU không có trong danh sách được giữ nguyên; `deleted_variant_ids` xóa tường minh |
| `GET /admin/dashboard/analytics?days=30` | `top_products:[{product_id,name,quantity}]`, `status_counts`, `top_skus:[{sku,quantity,available_quantity}]`, `revenue_minor`, `paid_orders` |
| `GET/POST /admin/customer-groups` | Danh sách / tạo `{name}`; phần tử `{id,name}` |
| `PATCH/DELETE /admin/customer-groups/{id}` | Đổi `{name}` / xóa nhóm; khách thuộc nhóm được đặt `group_id=null` |
| `PATCH /admin/customers/{customer_id}/group` | `{group_id:number|null}`; customer summary bổ sung `group_id` |
| `GET/POST /admin/vip-tiers` | Danh sách / tạo `{code,min_completed_spend_minor}`; phản hồi bổ sung `id` |
| `PATCH/DELETE /admin/vip-tiers/{id}` | Sửa các trường tier / xóa; tier đang được ưu đãi tham chiếu trả 409 |
| `GET/POST /admin/orders/{order_code}/notes` | Danh sách mới trước / thêm `{body}`; phản hồi `{id,body,admin_id,created_at}` |
| `GET/POST /admin/customers/{customer_id}/notes` | Tương tự ghi chú đơn, chỉ áp dụng tài khoản customer |
| `POST /admin/inventory/bulk` | `{items:[{sku,on_hand}]}` tối đa 500 SKU, đặt tồn tuyệt đối trong một giao dịch; trả danh sách `{variant_id,product_id,sku,on_hand,reserved,available_quantity}` |
| `GET /admin/inventory/movements` | Bộ lọc `sku`, `before` là ID cursor, `limit` 1–200; danh sách mới trước, gồm lượng tồn/giữ trước và sau, SKU và thời điểm |
| `GET/POST /admin/promotions`, `GET/PATCH/DELETE /admin/promotions/{id}` | Hợp đồng sale/combo cũ, mở rộng `kind=vip`, `vip_tier_id`, `variant_ids`; VIP bắt buộc tier, có thể bỏ product_ids để áp dụng toàn giỏ |
| `POST /admin/promotions/preview` | `{customer_id,items:[{variant_id,quantity}]}`; trả `{subtotal_minor,discount_minor,total_minor,discounts,not_applied}`; tổng chưa gồm vận chuyển, không giữ kho hoặc tạo đơn |

Category create/update/response thêm `attributes:Record<string,string[]>` (mặc định `{}`), giữ nguyên các đường dẫn category hiện có.

`options` hỗ trợ trục tùy ý, chuẩn hóa Unicode và khoảng trắng, hai trục chuẩn là `Size` và `Màu sắc`. Giữ tương thích `size/color` cũ; public variant, cart, order snapshot và email truyền thuộc tính động/mã màu. Mỗi tổ hợp options là duy nhất trong product, giữ nguyên ID SKU hiện hữu. Ảnh variant dùng `image_urls`; ảnh đơn hàng tiếp tục theo cơ chế media hiện có, không tạo bản sao ảnh bất biến.

Editor dùng khóa product → variant → inventory, kiểm tra phiên bản (409 khi cũ), không chấp nhận tồn thấp hơn lượng đang giữ, không ghi đè hàng loạt giá qua PATCH product cũ khi có nhiều SKU. SKU đang có tham chiếu được giữ lại; xóa bị chặn hoặc dùng luồng vô hiệu hóa hiện có. Bulk kho cũng tăng phiên bản product. Trigger PostgreSQL ghi thay đổi cả on_hand và reserved trong cùng giao dịch, kể cả từ checkout.

Analytics lấy đơn `payment_status=PAID` và không `CANCELLED`, trong N ngày lịch theo UTC+7, dựa `created_at` của đơn, top 10. `status_counts` cũng chỉ tính tập đơn đã thanh toán này.

Hạng VIP tiếp tục tính tự động từ chi tiêu đơn COMPLETED theo quy tắc đang có. `variant_ids=[]` nghĩa là không giới hạn SKU; danh sách có giá trị là bộ lọc trên các product đã chọn, mọi ID phải thuộc product_ids. Bộ tính checkout, preview và giá sale công khai cùng tôn trọng giới hạn SKU. Ưu đãi lớn nhất thắng, hòa thì ID nhỏ hơn, không cộng dồn. VIP không được quảng cáo thành giá sale công khai.

## Kiểm tra trước khi tích hợp

- Chuỗi Alembic: `ce0100000001` (thuộc tính động) → `ce0100000002` (commerce, trigger kho) → `ce0100000003` (FK ưu đãi-SKU).
- `python -m pytest tests/unit_tests -q`: **124 passed**, gồm SQLite riêng trong bộ nhớ và HTTP qua TestClient; DB_HOST=127.0.0.1, DB_PORT=1 để ngăn truy cập DB thật.
- `python -m alembic heads`: một head `ce0100000003`; `python -m compileall -q app migrations` và `git diff --check` thành công.
- Bổ sung test PostgreSQL `test_bulk_inventory_ledger_rollback` và mở rộng test dashboard/product. Chưa chạy integration PostgreSQL, migration upgrade/downgrade thật hoặc contention: Docker daemon không hoạt động tại worker. SQLite không chứng minh hành vi khóa hoặc trigger PostgreSQL.

## Kết quả tích hợp

Admin dùng API cho ghi chú đơn hàng, khách hàng, nhóm khách và hạng VIP. Lịch sử biến động kho lấy từ trigger PostgreSQL. Ghi chú kho riêng và sửa hoặc xóa ghi chú chưa có API.

Chạy `python -m alembic upgrade head` trong `be/` để áp dụng cả migration thương mại và AI. Điểm hợp nhất là `cg24merge001`. Đã kiểm tra nâng cấp từ `b521ca7ce110` với hai SKU có tồn kho và hàng đang giữ, đồng thời xác minh rollback điều chỉnh kho không để lại bản ghi lịch sử.

Đã chạy `python -m pytest tests -q` với PostgreSQL 16 và pgvector trong container riêng. Cả 472 test đều qua, bao gồm trường hợp tạo 23 trong 24 tổ hợp và giới hạn ưu đãi cho một SKU. Test AI mô phỏng Cloudflare. Xem [hướng dẫn lập chỉ mục](../be/README-AI.md) trước khi chuyển mô hình.
