# CycleGo

CycleGo là cửa hàng xe đạp và phụ kiện. Dự án dùng Next.js cho giao diện, FastAPI cho API và PostgreSQL cho dữ liệu. Phần thiết kế này là đầu ra của **HH01** và mô tả schema đích cho migration **HH02**.

## ERD

![ERD CycleGo gồm tài khoản, sản phẩm, SKU, giỏ hàng, đơn hàng, tồn kho, thanh toán và ưu đãi](docs/images/erd.png)

[Mở ảnh kích thước đầy đủ](docs/images/erd.png) · [Xem và chỉnh sửa nguồn Mermaid](docs/erd.mmd)

**Cách đọc sơ đồ.** `PK` là khóa chính, `FK` là khóa ngoại, `UK` là khóa duy nhất. `||` biểu thị đúng một, `o|` hoặc `|o` biểu thị không hoặc một, `o{` biểu thị không hoặc nhiều, và `|{` biểu thị một hoặc nhiều. Các khóa duy nhất nhiều cột và quy tắc cập nhật trong giao dịch được ghi bên dưới.

### Từ danh mục đến đơn hàng

| Nhóm | Thiết kế |
| --- | --- |
| Tài khoản | `users` dùng khóa số nguyên theo model hiện tại. Mỗi bản ghi có một phương thức đăng nhập (`local`, `google` hoặc `facebook`). Cùng địa chỉ email có thể xuất hiện trên ba tài khoản riêng, mỗi tài khoản có địa chỉ, giỏ và lịch sử đơn theo `user_id` của mình. |
| Danh mục và hãng | `categories` phân loại xe và phụ kiện, ví dụ xe địa hình, xe đua hoặc mũ bảo hiểm. `brands` lưu tên hãng, slug và URL ảnh đại diện của hãng. Một hãng có nhiều sản phẩm. `products.brand_id` có thể để trống với sản phẩm không có hãng. |
| Mẫu xe và thông số | `products` phân biệt xe và phụ kiện. `bicycle_specs` lưu thông số chung của mẫu xe, gồm cỡ bánh theo inch, chất liệu khung, loại phanh và số tốc độ. Mỗi mẫu xe có tối đa một bộ thông số. |
| SKU và ảnh sản phẩm | `product_variants` giữ mã SKU, size khung, màu và giá bán. Phụ kiện có một lựa chọn bán vẫn có một SKU. Ảnh dùng chung có `variant_id` để trống. Ảnh gắn SKU phải thuộc cùng sản phẩm với SKU đó. |
| Giỏ hàng | `cart_items` tham chiếu SKU. Cùng SKU thì cộng số lượng vào một dòng, còn SKU khác thì tạo dòng riêng. Khi xác nhận, FastAPI đọc lại giỏ, giá và tồn kho. |
| Đơn hàng | `orders` lưu tên, điện thoại, địa chỉ nhận và các khoản tiền tại thời điểm đặt. `order_code` có định dạng `CG-ddmmyyyy-XXXXXX` (ví dụ `CG-17122026-K7M3QX`), trong đó `XXXXXX` gồm 6 ký tự thuộc `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`. `order_items` lưu mã SKU, tên, size, màu, đơn giá và số lượng lúc mua. Việc sửa sổ địa chỉ hay đổi thông tin sản phẩm sau đó vẫn giữ nguyên nội dung đơn cũ. |
| Kho | `inventory` có một bản ghi cho mỗi SKU theo giả định một kho. `inventory_reservations` giữ số lượng cho từng cặp đơn–SKU, kèm hạn và trạng thái. Số lượng còn bán bằng `on_hand - reserved`. |
| Thanh toán | `payments` lưu phương thức đã chọn cho từng lần thử thanh toán. Trên Checkout, **Thanh toán quốc tế qua Stripe** là một lựa chọn thanh toán online và được lưu bằng `method = stripe`. `payment_events` lưu sự kiện của phương thức thanh toán để xử lý sự kiện gửi lặp. |
| Ưu đãi | `promotions` lưu cấu hình sale, combo và VIP. `promotion_products` gắn sản phẩm và số lượng tối thiểu. Hạng VIP dựa trên tổng chi tiêu của các đơn đã hoàn tất. `order_discounts` lưu tên, loại và số tiền giảm đã áp dụng để tra cứu lịch sử. |

### Khóa và ràng buộc cho migration

| Bảng | Ràng buộc cần áp dụng |
| --- | --- |
| `users`, `user_addresses` | Tài khoản `local` yêu cầu email và mật khẩu đã băm, với `provider_subject` để trống. Email chuẩn hóa chỉ có ràng buộc duy nhất trong nhóm `local`. Tài khoản `google` và `facebook` yêu cầu `provider_subject` và để trống mật khẩu. Cặp `(auth_provider, provider_subject)` duy nhất để tra cứu đăng nhập. Mỗi tài khoản có tối đa một địa chỉ mặc định. |
| `brands`, `bicycle_specs` | Slug của hãng duy nhất, `logo_url` có thể để trống. `bicycle_specs.product_id` vừa là PK vừa là FK và chỉ trỏ đến sản phẩm loại xe. Cỡ bánh và số tốc độ phải lớn hơn 0 khi có giá trị. |
| `product_variants`, `product_images` | Mã SKU duy nhất. Mỗi sản phẩm có tối đa một SKU cho mỗi cặp size/màu đã chuẩn hóa, kể cả khi một hoặc cả hai giá trị để trống. Nếu ảnh chỉ định SKU, dùng khóa ngoại ghép để kiểm tra SKU thuộc đúng sản phẩm. |
| `carts`, `cart_items` | Mỗi tài khoản có tối đa một giỏ đang hoạt động. Cặp `(cart_id, variant_id)` duy nhất và số lượng phải lớn hơn 0. |
| `orders`, `order_items` | `order_code` duy nhất, định dạng `CG-ddmmyyyy-XXXXXX` với `XXXXXX` gồm 6 ký tự thuộc `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`. `currency` có ràng buộc `CHECK (currency = 'VND')`. `status` chỉ nhận `PENDING_PAYMENT`, `PAID`, `PROCESSING`, `SHIPPING`, `COMPLETED` hoặc `CANCELLED`. `payment_status` là chuỗi không null, mặc định `UNPAID`, chỉ nhận `UNPAID`, `PAID`, `FAILED`, `EXPIRED` hoặc `REFUNDED`. Cặp `(user_id, checkout_key)` duy nhất. `checkout_fingerprint` nhận biết khi cùng khóa được dùng với nội dung yêu cầu khác. Chỉ tạo đơn có ít nhất một dòng và số lượng mỗi dòng phải lớn hơn 0. |
| `inventory`, `inventory_reservations` | `0 ≤ reserved ≤ on_hand`. Mỗi lượt giữ có số lượng dương và duy nhất theo `(order_id, variant_id)`. Kho, đơn và các lượt giữ của một lần đặt được ghi trong cùng giao dịch. |
| `payments`, `payment_events` | `payments.currency` có ràng buộc `CHECK (currency = 'VND')`. `payments.status` chỉ nhận `PENDING`, `PAID`, `FAILED`, `EXPIRED` hoặc `REFUNDED`. Phương thức là bắt buộc với mỗi lần thanh toán và mỗi sự kiện. Các mã phiên và giao dịch là duy nhất theo từng `method` khi có giá trị. Cặp `(method, external_event_id)` là duy nhất. Sự kiện đã đối chiếu phải có cùng phương thức với lần thanh toán liên quan. Mỗi đơn có tối đa một lần thanh toán được dùng để chốt đơn, ràng buộc bằng index duy nhất `uq_payments_successful_order` trên `order_id` với điều kiện `status = 'PAID'`. Nếu có giao dịch đến sau khi đơn đã được chốt, ghi nhận để đối soát. Khoản thanh toán phải khớp mã đơn, số tiền và tiền tệ đã lưu. |
| `promotions`, `promotion_products` | Cặp `(promotion_id, product_id)` duy nhất. Số lượng tối thiểu phải dương. Ưu đãi VIP yêu cầu hạng VIP, và ưu đãi có thời gian kết thúc phải kết thúc sau thời điểm bắt đầu. |

**Vòng đời sản phẩm.** Chỉ xóa danh mục khi không còn sản phẩm. Sản phẩm hoặc SKU đã được mua chuyển sang trạng thái ẩn bán và giữ liên kết với đơn cũ.

**Ví dụ mẫu xe.** Trail X1 thuộc danh mục xe địa hình và dùng ảnh hãng từ `brands.logo_url`. Mẫu có bộ thông số chung bánh 29 inch, khung nhôm, phanh đĩa và 18 tốc độ. SKU M đen và SKU L đỏ dùng chung bộ thông số, mỗi SKU có giá, tồn và ảnh sản phẩm riêng khi cần. Thiết kế hiện xem cỡ bánh là thông số chung của mẫu. Nếu shop bán nhiều cỡ bánh trong cùng mẫu, nhóm sẽ đưa cỡ bánh vào cấu hình SKU khi chốt quy tắc biến thể.

**Ví dụ tài khoản.** Nếu cùng một email được dùng để đăng ký bằng mật khẩu và đăng nhập lần đầu bằng Google và Facebook, CycleGo tạo ba `user_id` riêng. Khi quay lại bằng Google, CycleGo tìm theo ID người dùng Google để mở đúng tài khoản Google. Địa chỉ, giỏ và đơn luôn được tra theo `user_id` của tài khoản đang đăng nhập.

**Đơn vị tiền.** Chỉ dùng VND, tính bằng đồng; `orders.currency` và `payments.currency` đều có ràng buộc `CHECK (currency = 'VND')`. Các trường `*_minor` là số nguyên theo đơn vị nhỏ nhất của tiền tệ. Giảm theo phần trăm lưu bằng điểm cơ bản, trong đó 500 tương ứng 5%. Tổng tiền bằng tiền hàng trừ tiền giảm rồi cộng phí giao. FastAPI lưu các khoản này trước khi mở phiên thanh toán.

### Điểm chuyển trạng thái trong Checkout

Request Checkout chỉ gồm 4 trường: `variant_id`, `quantity`, địa chỉ và `checkout_key`. Request không có trường giá, giảm giá, phí giao hay tổng tiền; FastAPI tính lại mọi khoản tiền từ DB.

1. Khách xác nhận. FastAPI kiểm tra địa chỉ, giá và số lượng còn bán, sau đó lưu đơn chờ thanh toán cùng lượt giữ hàng. Nếu một dòng thiếu hàng, giao dịch được hoàn tác. Hai yêu cầu tranh cùng SKU cuối chỉ có một lượt giữ thành công.
2. FastAPI tạo lần thanh toán từ đơn đã lưu. Với Stripe test trong `HH08`, lưu `method = stripe`. Khi có mã Checkout Session và PaymentIntent, lưu lần lượt vào `external_session_id` và `external_transaction_id`. Gửi lại cùng yêu cầu nhận lại mã đơn đã tạo. Cùng khóa với nội dung khác được xử lý như yêu cầu xung đột. Thử lại hoặc đổi phương thức trong thời gian giữ hàng dùng cùng đơn. Trước khi mở lần thanh toán mới, kiểm tra lần trước đã kết thúc hoặc được vô hiệu hóa.
3. Webhook được xác minh và đối chiếu với lần thanh toán. Khi đơn đủ điều kiện chốt, cập nhật đơn và lượt giữ, đồng thời giảm cả `on_hand` lẫn `reserved` theo số lượng đã mua. Việc ghi nhận sự kiện và chốt tồn phải chịu được webhook gửi lặp hoặc đến đồng thời.
4. Khi hủy đơn hoặc hết hạn giữ, giảm `reserved` để hàng bán lại được. Thanh toán đến sau khi đơn đã `CANCELLED` không mở lại đơn: hoàn tiền trên Stripe, đặt `payment_status = REFUNDED` và ghi vào `payment_events`.

Ví dụ SKU xe size M còn **1 chiếc**. Ban đầu tồn thực là 1, đang giữ là 0. Khách A đặt thành công thì tồn thực vẫn là 1, đang giữ là 1 và khách B thấy còn bán 0. Nếu A thanh toán, tồn thực và đang giữ cùng về 0. Nếu lượt giữ của A hết hạn, tồn thực vẫn là 1 và số lượng còn bán trở về 1.

**Phương thức thanh toán.** Khách chọn **Thanh toán quốc tế qua Stripe** trên Checkout và được chuyển tới phiên Stripe của đơn. Lần thanh toán giữ mã phương thức `stripe` trong suốt quá trình xử lý. Với các phương thức do shop xác nhận, mã phiên có thể để trống. Nếu nhóm mở COD, cần thống nhất thời điểm chốt tồn khi xác nhận xử lý đơn và thời điểm ghi nhận đã thu tiền khi giao hàng.

### Trạng thái đơn và trạng thái thanh toán

**`orders.status`** chỉ nhận 6 giá trị:

| Giá trị | Mô tả |
| --- | --- |
| `PENDING_PAYMENT` | Đơn đã tạo và đang chờ thanh toán. |
| `PAID` | Đơn đã thanh toán thành công. |
| `PROCESSING` | Đơn đang được xử lý. |
| `SHIPPING` | Đơn đang giao. |
| `COMPLETED` | Đơn đã hoàn tất. |
| `CANCELLED` | Đơn đã hủy, gồm khi phiên thanh toán hết hạn. |

**`orders.payment_status`** chỉ nhận 5 giá trị:

| Giá trị | Mô tả |
| --- | --- |
| `UNPAID` | Chưa thanh toán; giá trị mặc định của đơn mới. |
| `PAID` | Đã thanh toán thành công. |
| `FAILED` | Giao dịch thanh toán lỗi. |
| `EXPIRED` | Phiên thanh toán hết hạn. |
| `REFUNDED` | Đã hoàn tiền. |

**`payments.status`** chỉ nhận 5 giá trị:

| Giá trị | Mô tả |
| --- | --- |
| `PENDING` | Lần thanh toán đang chờ xử lý. |
| `PAID` | Lần thanh toán đã thành công. |
| `FAILED` | Lần thanh toán lỗi. |
| `EXPIRED` | Phiên thanh toán hết hạn. |
| `REFUNDED` | Lần thanh toán đã được hoàn tiền. |

**Chuyển trạng thái liên quan thanh toán**

| Sự kiện | `orders.status` | `orders.payment_status` | `payments.status` | Ghi chú |
| --- | --- | --- | --- | --- |
| Thanh toán thành công | `PENDING_PAYMENT` → `PAID` | → `PAID` | → `PAID` | |
| Giao dịch lỗi | Giữ `PENDING_PAYMENT` | → `FAILED` | → `FAILED` | |
| Sau `FAILED`, thanh toán lại thành công | → `PAID` | `FAILED` → `PAID` | Lần thanh toán mới `PAID` | |
| Phiên thanh toán hết hạn | → `CANCELLED` | → `EXPIRED` | → `EXPIRED` | Trả lại số lượng đã giữ. |
| Thanh toán đến sau khi đơn đã `CANCELLED` | Giữ `CANCELLED` | → `REFUNDED` | — | Không mở lại đơn; hoàn tiền trên Stripe; ghi vào `payment_events`. |

### Điểm cần chốt với nhóm trước khi triển khai nghiệp vụ

| Đầu mối | Nội dung cần chốt |
| --- | --- |
| Tuấn Khanh · `TK01`, `TK06` | Vai trò, trường hồ sơ, quy tắc tách tài khoản theo phương thức đăng nhập và cấu trúc địa chỉ Checkout. |
| Minh Chiến · `MC01`, `MC04`, `MC05` | Tên trạng thái đơn, cấu trúc dữ liệu tạo đơn, khóa nhận diện yêu cầu lặp và thời hạn giữ hàng. |
| Minh Hoàng · `MH01`, `MH02`, `MH03` | Cách đối chiếu phiên và sự kiện thanh toán. |
| Mạnh Huy · `DH01`, `DH03`, `DH05` | Phạm vi sale theo sản phẩm, điều kiện combo, ngưỡng VIP và quy tắc chọn ưu đãi. Lấy mức giảm cao nhất là đề xuất của `DH01`. |

## Khởi tạo PostgreSQL và dữ liệu mẫu · HH02

Từ thư mục gốc, tạo `be/.env` từ mẫu nếu chưa có, rồi điền `DB_PASSWORD` trong file đó. Nếu dùng lại volume PostgreSQL đã khởi tạo, điền đúng tên database, tài khoản và mật khẩu hiện có.

```powershell
if (-not (Test-Path be/.env)) { Copy-Item be/.env.example be/.env }
# Sau khi điền DB_PASSWORD trong be/.env
docker compose --env-file be/.env -f be/database/docker-compose.yml up -d --wait postgres
```

Sau khi PostgreSQL sẵn sàng, chạy lệnh dưới đây từ thư mục gốc của repo. Alembic và seed đọc cấu hình từ cùng file `be/.env`. Nếu đã có môi trường Python của backend thì có thể chạy hai lệnh cuối trong môi trường đó.

```powershell
cd be
python -m venv .venv
$dbPython = ".\.venv\Scripts\python.exe"
& $dbPython -m pip install "sqlmodel==0.0.39" "sqlalchemy==2.0.52" "alembic==1.19.1" pydantic-settings python-dotenv psycopg2-binary
& $dbPython -m alembic upgrade head
& $dbPython -m app.seed_shop
```

Seed tạo hãng Trail Demo có ảnh đại diện, mẫu xe Trail X1 có thông số chung và một mũ bảo hiểm. Các mã SKU dùng để thử API và Checkout sau này.

| SKU | Sản phẩm | Giá mẫu | Tồn khi nạp lần đầu |
| --- | --- | ---: | ---: |
| `DEMO-X1-M-BLK` | Trail X1 size M màu đen | 4.500.000 ₫ | 1 |
| `DEMO-X1-L-RED` | Trail X1 size L màu đỏ | 4.600.000 ₫ | 0 |
| `DEMO-HELMET` | Mũ Trail | 300.000 ₫ | 8 |

Seed cũng tạo hạng khách hàng `VIP1` (tổng chi tiêu hoàn tất từ 10.000.000 ₫) và ba ưu đãi mẫu để thử Checkout. Quy tắc chọn ưu đãi nằm trong [docs/promotion-rules.md](docs/promotion-rules.md).

| Ưu đãi | Loại | Mức giảm | Áp dụng cho |
| --- | --- | --- | --- |
| `Sale 10% Trail X1` | sale | 10% | `DEMO-X1-M-BLK` |
| `Combo xe + mũ Trail` | combo | 200.000 ₫ | `DEMO-X1-M-BLK` + `DEMO-HELMET` |
| `VIP1 giảm 5%` | vip (`VIP1`) | 5% | Toàn giỏ |

Ưu đãi có hiệu lực từ 01/01/2026 đến hết 31/12/2027 (UTC).

Chạy lại seed sẽ bổ sung bản ghi mẫu còn thiếu và giữ giá, tồn, ưu đãi của các mục đã có. Migration `f4a2c6e81b30` nối tiếp lịch sử Alembic hiện tại, giữ dữ liệu hóa đơn và chuyển tài khoản cũ sang nhóm `local`. Nếu database cũ có email trùng sau khi bỏ khoảng trắng và chuẩn hóa chữ thường, migration dừng để nhóm xử lý từng tài khoản trước khi chạy lại.

## API danh mục và sản phẩm

| Endpoint | Kết quả trong trường `data` |
| --- | --- |
| `GET /api/v1/categories` | Danh sách danh mục có `id`, tên và `slug` để dựng bộ lọc. |
| `GET /api/v1/products` | `items`, `page`, `page_size` và `total`. Mỗi sản phẩm xuất hiện một lần, theo thứ tự ID giảm dần. |
| `GET /api/v1/products/{slug}` | Thông tin mẫu, hãng, thông số xe, ảnh chung, danh sách SKU đang hiển thị và `selected_variant_id`. |

Danh sách hỗ trợ tìm tên với `q`, lọc theo slug danh mục với `category`, và lọc nhóm hàng với `product_type=bicycle` hoặc `product_type=accessory`. Giá `min_price` và `max_price` tính bằng VND, gồm cả hai đầu mút. `in_stock=true` yêu cầu cùng một SKU vừa khớp giá vừa còn hàng. `page` bắt đầu từ 1 và `page_size` mặc định là 12, tối đa 100.

Ví dụ lọc Trail X1 theo giá của SKU L đỏ trong bộ seed:

```text
GET /api/v1/products?q=Trail&category=demo-mtb&min_price=4550000&max_price=4650000
```

Thẻ sản phẩm trả khoảng giá của **các SKU khớp bộ lọc**. `in_stock` cho biết mẫu còn bất kỳ SKU nào có thể bán, còn `matching_in_stock` chỉ xét những SKU khớp bộ lọc. Với dữ liệu seed, ví dụ trên có `in_stock=true`, `matching_in_stock=false` và `matched_variant_id` trỏ tới L đỏ. Thêm `in_stock=true` vào request sẽ trả danh sách rỗng nếu bản L đỏ vẫn hết hàng.

Giao diện chuyển `matched_variant_id` sang `variant_id` khi gọi chi tiết để mở đúng bản đã thấy trong danh sách. Nếu mở chi tiết trực tiếp, API ưu tiên chọn SKU còn bán, sau đó ưu tiên giá thấp hơn. `available_quantity` là tồn thực trừ số đang giữ. Mỗi SKU dùng ảnh riêng nếu có, rồi dùng ảnh chung của mẫu. SKU hết hàng vẫn có trong danh sách biến thể với số lượng 0. ID của SKU thuộc mẫu khác hoặc đã ẩn trả `404`.

## Cấu trúc backend của shop

- 19 model SQLModel nằm trong [be/app/model/](be/app/model/), mỗi model có một file như `product.py` và `inventory.py`. [shop.py](be/app/model/shop.py) đăng ký các bảng cho FastAPI, Alembic và lệnh hết hạn giữ tồn.
- [be/app/repository/](be/app/repository/) chứa các truy vấn danh mục, sản phẩm và tồn kho. [be/app/services/](be/app/services/) chứa `CatalogService` và `InventoryService`.
- Router catalog nằm trong [be/app/api/v1/endpoints/](be/app/api/v1/endpoints/), schema nằm trong [be/app/schema/](be/app/schema/) và lệnh hết hạn giữ tồn nằm trong [expire_inventory.py](be/app/expire_inventory.py).

Checkout sẽ tạo đơn `PENDING_PAYMENT` và các dòng đơn, sau đó gọi Inventory bằng cùng session PostgreSQL. Inventory lấy số lượng từ dòng đơn, khóa các SKU theo thứ tự ID và giữ đủ hàng cho toàn bộ đơn trong giao dịch của bên gọi. Lỗi thiếu hàng trả danh sách SKU, số lượng yêu cầu và số lượng còn bán. Gọi lại với cùng đơn khi lượt giữ vẫn còn hiệu lực trả hạn giữ ban đầu.

Sau khi xác minh thanh toán, module thanh toán sẽ gọi Inventory để chốt tồn trước khi đổi trạng thái đơn, trong cùng giao dịch. Thanh toán đến sau hạn giữ cần đối soát. Từ thư mục `be`, có thể chạy lệnh dưới đây để giải phóng các lượt giữ đã hết hạn. Mỗi giao dịch xử lý một đơn.

```powershell
python -m app.expire_inventory --limit 100
```

## Tài liệu dự án

| Tài liệu | Nội dung |
| --- | --- |
| [`docs/PRD.md`](docs/PRD.md) | PRD tổng quan: mục tiêu, phạm vi, phân công 8 thành viên, 20 bảng dữ liệu, yêu cầu chức năng, lịch triển khai và định nghĩa hoàn thành |
| [`docs/coding-standards.md`](docs/coding-standards.md) | Chuẩn git/commit, Python–FastAPI, Next.js, OAuth, email, API admin, RAG, kiểm thử |
| [`docs/design-system.md`](docs/design-system.md) | Token màu/chữ/khoảng cách, đặc tả component, quy tắc hiển thị giá, trạng thái nút mua, giao diện quản trị và khung chat |
| [`docs/key-rotation.md`](docs/key-rotation.md) | Xoay `SECRET_KEY`, mật khẩu DB, MinIO, Stripe, OAuth, Mailtrap, Gemini |
| [`docs/restore.md`](docs/restore.md) | Sao lưu và phục hồi PostgreSQL, MinIO, chỉ mục chatbot, cấu hình |
| [`docs/erd.mmd`](docs/erd.mmd) | Nguồn Mermaid của ERD |
| [`docs/focusproject-tickets.md`](docs/focusproject-tickets.md) | Bản đồ milestone/epic trên FocusProject ↔ 90 mã việc trong Sheet |

Tiến độ và phân công theo dõi ở Google Sheet của nhóm (90 việc, 8 tab thành viên); bản thiết kế ở
Figma: https://www.figma.com/design/Ciq91eTuCyaTRGcrWZGBGS/CycleGo.
