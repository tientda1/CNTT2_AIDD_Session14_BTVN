# Tài liệu bàn giao: Giặt Là Cô Ba

Người bàn giao: Học viên nhận repo (bài Session 14)          Ngày: 31/12/2026

## App làm gì

- Giao diện React (Vite) trong `src/App.jsx`: form nhập phiếu, danh sách phiếu, tìm kiếm theo tên/số điện thoại, lọc trạng thái, nút chuyển trạng thái/huỷ, dòng doanh thu hôm nay.
- Máy chủ Node trong `server.js` (không dùng framework): phục vụ API JSON và tệp tĩnh đã build trong `dist/`; mặc định cổng `PORT=4310`, DB `DB_PATH=shop.db` (SQLite, thư viện `node:sqlite` có sẵn của Node).
- Dữ liệu: bảng `orders` trong SQLite, các cột `id`, `customer`, `phone`, `service`, `weight`, `total`, `status`, `received_date`, `pickup_date`, `delivered_date`, `express`.
- Dịch vụ và giá mỗi kg: `wash` = Giặt 15.000 đ, `wash_dry` = Giặt sấy 20.000 đ, `wash_iron` = Giặt ủi 30.000 đ.
- Tính tiền: giá × kg; giảm 10% nếu từ 5 kg; nếu giặt gấp (`express = true`) cộng thêm 30% **sau** giảm giá; làm tròn về đồng.
- Hẹn trả: giặt gấp hẹn trả trong ngày, phiếu thường +2 ngày.
- Trạng thái phiếu: `received` (Mới nhận) → `washing` (Đang giặt) → `ready` (Chờ trả) → `delivered` (Đã trả); từ `received` có thể `cancelled` (Đã huỷ). Không chuyển trạng thái khác được (máy chủ trả 409).
- Báo cáo: `/api/report` trả số phiếu và doanh thu các phiếu `delivered` có `delivered_date` trong ngày (mặc định hôm nay). Chức năng xuất CSV đã bỏ.

## Cách chạy và kiểm

    npm install
    npm run build
    npm start

- Yêu cầu Node.js 22.13 trở lên. Mở http://localhost:4310.
- Nếu môi trường đang đặt `NODE_ENV=production`, `npm install` bỏ qua devDependencies (thiếu Vite); cài bằng `npm install --include=dev` hoặc đặt `NODE_ENV=development`.
- Đổi cổng/DB bằng biến môi trường `PORT`, `DB_PATH` (đường dẫn tệp SQLite).
- Nếu chưa build, mở web sẽ thấy thông báo `Chưa có giao diện. Chạy npm run build trước.`
- `npm run dev` chạy Vite cổng 4311, proxy `/api` sang `http://localhost:4310`; muốn dùng thì chạy `npm start` song song.
- `npm test` chạy 7 test (`node --test tests`) trên DB tạm trong thư mục temp, không đụng `shop.db`.
- Kiểm nhanh bằng tay:
  1. Nhập 5 kg Giặt sấy, không gấp → tạm tính 90.000 đ, lưu phiếu cũng 90.000 đ.
  2. Nhập 3 kg Giặt sấy, tích Giặt gấp → tạm tính 78.000 đ, phiếu có GẤP, hẹn trả hôm nay.
  3. Nhập 5 kg Giặt sấy, tích Giặt gấp → tạm tính 117.000 đ, phiếu có GẤP, hẹn trả hôm nay.
  4. Bấm chuyển trạng thái #2 Mai (Chờ trả) → Đã trả, dòng báo cáo hôm nay tăng lên.
- Bản sao lưu DB trước khi chạy bản giặt gấp: `..\backups\shop-before-express.db` (nằm ngoài repo để không đẩy `.db` lên GitHub; checksum trong `docs/evidence/legacy-db-backup.txt`).

## Sơ đồ

Luồng giao diện → máy chủ → cơ sở dữ liệu:

```mermaid
flowchart LR
  User["Nhân viên quầy"] --> Form
  subgraph UI["Giao diện React (src/App.jsx)"]
    Form["Form nhập phiếu + Tạm tính"]
    List["Danh sách phiếu + Tìm/lọc"]
    Today["Dòng doanh thu hôm nay"]
  end
  subgraph SRV["Máy chủ Node (server.js)"]
    OrdersAPI["GET/POST /api/orders"]
    StatusAPI["POST /api/orders/:id/status"]
    ReportAPI["GET /api/report"]
    Calc["calc() tính tiền"]
    Static["Phục vụ tệp dist/"]
  end
  DB[("SQLite shop.db - bảng orders")]
  Static -->|"index.html + JS/CSS"| Form
  Form -->|"POST JSON (express)"| OrdersAPI
  List -->|"GET ?q=&status="| OrdersAPI
  List -->|"POST {status}"| StatusAPI
  Today -->|"GET /api/report"| ReportAPI
  OrdersAPI --> Calc
  OrdersAPI -->|"INSERT / SELECT"| DB
  StatusAPI -->|"UPDATE status, delivered_date"| DB
  ReportAPI -->|"SELECT delivered hôm nay"| DB
```

Vòng đời một phiếu giặt:

```mermaid
stateDiagram-v2
  state "Mới nhận (received)" as received
  state "Đang giặt (washing)" as washing
  state "Chờ trả (ready)" as ready
  state "Đã trả (delivered)" as delivered
  state "Đã huỷ (cancelled)" as cancelled
  [*] --> received: POST /api/orders (tạo phiếu)
  received --> washing: Chuyển: Đang giặt
  received --> cancelled: Huỷ
  washing --> ready: Chuyển: Chờ trả
  ready --> delivered: Chuyển: Đã trả
  delivered --> [*]
  cancelled --> [*]
  note right of received
    pickup_date = hôm nay nếu express = true
    pickup_date = hôm nay + 2 ngày nếu express = false
  end note
```

Ba điều agent giải thích mà tôi đã tự đối chiếu:

| Điều agent nói | Tôi kiểm bằng cách | Đúng hay sai |
|---|---|---|
| Máy chủ mặc định chạy cổng 4310 và phục vụ giao diện đã build trong `dist/` (`server.js:9,133-137`) | Chạy `npm run build` rồi `npm start`, log hiện `Dang chay o http://localhost:4310`, mở trình duyệt thấy form; xem `server.js:136` có thông báo yêu cầu build | Đúng |
| Dữ liệu lưu trong SQLite `shop.db` bảng `orders`, không phải `data.json` (`server.js:10-17`) | Sau khi chạy, thấy tệp `shop.db` xuất hiện; mở bằng `node:sqlite` thấy bảng `orders` có 4 phiếu mẫu ban đầu (sau đó 5, 6 phiếu); không có `data.json` | Đúng |
| Vòng đời phiếu là `received → washing → ready → delivered`, chỉ `received` mới huỷ được (`server.js:107-110`, `src/App.jsx:4-5,82-83`) | Xem ảnh `bug-01-preview-90000.png`: #4 Mới nhận có nút "Chuyển: Đang giặt" và "Huỷ"; #3 Đang giặt có "Chuyển: Chờ trả"; #2 Chờ trả có "Chuyển: Đã trả"; #1 Đã trả không có nút | Đúng |
| Tạm tính ở giao diện tính giảm từ đúng 5 kg, còn máy chủ tính từ trên 5 kg (`src/App.jsx:28` bản gốc `w >= 5`, `server.js` bản gốc `weight > 5`) | Nhập 5 kg Giặt sấy: màn hình hiện Tạm tính 90.000 đ (`bug-01-preview-90000.png`) nhưng bấm lưu ra 100.000 đ (`bug-02-saved-100000.png`) | Đúng (đây là lỗi #7, đã sửa) |
| Báo cáo hôm nay do `/api/report` tính từ phiếu `delivered` có `delivered_date` hôm nay; CSV đã bỏ (`server.js:116-126`) | Giao diện hiện "Hôm nay đã trả 1 phiếu, thu 45.000 đ", khớp phiếu #1 Anh Dũng 3 kg Giặt = 45.000 đ, trạng thái Đã trả hôm nay; thử `/api/export` không có (404) | Đúng |

## README cũ sai ở đâu

| README cũ | Thực tế trong app | Bằng chứng |
|---|---|---|
| `README.md:8` ghi `npm run server` | Không có script `server`; phải chạy `npm install`, `npm run build`, `npm start` | `package.json:5-10` chỉ có `start`, `dev`, `build`, `test` |
| `README.md:10` ghi mở `http://localhost:3000` | Cổng mặc định là 4310 | `server.js:9` `process.env.PORT \|\| 4310`; log khi chạy |
| `README.md:15` ghi "Giảm 10% cho đơn từ 10 kg" | Giảm 10% từ 5 kg (tính cả đúng 5 kg) | `server.js:66`, `src/App.jsx:28`, bảng giá dán quầy trong `docs/bug-ticket.md` |
| `README.md:16` ghi trạng thái `dang nhan -> dang giat -> da tra` | Có 5 trạng thái: Mới nhận → Đang giặt → Chờ trả → Đã trả; Mới nhận có thể Huỷ | `src/App.jsx:4-5`, `server.js:107-110` |
| `README.md:17` ghi "Xuat file CSV doanh thu cuoi thang" | CSV đã bỏ; chỉ còn `/api/report` doanh thu hôm nay, hiện ở dòng đầu giao diện | `server.js:116-126` (ghi chú "xuat csv - bo roi"), `src/App.jsx:53` |
| `README.md:21` ghi lưu trong `data.json`, xoá file đó để xoá dữ liệu | Lưu trong SQLite `shop.db` (hoặc `DB_PATH`), bảng `orders`; `.db` bị `.gitignore` | `server.js:10-17`, `.gitignore` dòng `*.db` |
| README thiếu | Thiếu bước `npm run build`, biến `PORT`/`DB_PATH`, `npm run dev` cổng 4311, tìm kiếm/lọc, báo cáo hôm nay, giặt gấp/`express`/chữ GẤP, `npm test`, và phiếu mẫu giữ giá cũ 100.000 đ | Đã cập nhật toàn bộ README theo các phần này |

Ghi chú: `README.md:25` "in phiếu" vẫn là việc chưa làm, giữ nguyên.

## Phiếu lỗi #7

- Cách tái hiện:
  1. Chạy app bản gốc: `npm install`, `npm run build`, `npm start`, mở `http://localhost:4310`.
  2. Nhập Tên khách `Chị Hạnh`, Số điện thoại `0901000444`, chọn dịch vụ `Giặt sấy`, Số kg `5`.
  3. Màn hình hiện `Tạm tính: 90.000 đ` — ảnh `docs/evidence/bug-01-preview-90000.png`.
  4. Bấm `Lưu phiếu`: báo `Đã lưu phiếu #5, thành tiền 100.000 đ`; thẻ #5 ghi `Giặt sấy 5 kg · 100.000 đ` — ảnh `docs/evidence/bug-02-saved-100000.png`.
  5. Phiếu mẫu #4 Chị Hạnh 5 kg trong máy cũng đang là 100.000 đ.
- Nguyên nhân (lời của tôi):
  Máy chủ và giao diện là hai nơi tính tiền riêng. Trong `calc()` của `server.js` bản gốc có `if (weight > 5)` nên chỉ giảm khi **trên** 5 kg; còn bảng giá ghi "Từ 5 kg được giảm 10%" và phần tạm tính ở `App.jsx` dùng `if (w >= 5)` nên giảm cả khi **đúng** 5 kg. Vì vậy ở đúng mốc 5 kg, màn hình hiện 90.000 đ (đã giảm 10%) còn máy chủ lưu 100.000 đ (không giảm). Không phải lỗi cơ sở dữ liệu hay lỗi hiển thị; chỉ là ngưỡng giảm giá lệch nhau giữa hai nơi (code cũ cũng tự nhắc "sua gia thi nho sua ca ben App.jsx").
- Đã sửa gì:
  - Đổi đúng một điều kiện trong `calc()`: `weight > 5` → `weight >= 5` (`server.js:66`). Không sửa file test khi sửa code.
  - Thêm test hồi quy `tests/bug-ticket-7.test.js` (5 kg Giặt sấy = 90.000 đ; 4,9 kg Giặt sấy = 98.000 đ) và harness `tests/server-harness.js`, script `npm test` trong `package.json:9`.
  - Không đổi đường dẫn API, tên trường, biến môi trường hay lệnh `npm start`.
- Test đỏ trước, xanh sau (dán kết quả):
  Trước khi sửa (`docs/evidence/bug7-test-red.txt`):

      ✖ bug #7: saving 5 kg wash_dry charges 90,000 after 10% discount
        AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
        100000 !== 90000
      ✔ bug #7: amounts below 5 kg are not discounted
      ℹ tests 2
      ℹ pass 1
      ℹ fail 1

  Sau khi sửa (`docs/evidence/bug7-test-green.txt`; sau yêu cầu giặt gấp chạy toàn bộ 7 test, xem thêm `review-fix-test-green.txt`):

      ✔ bug #7: saving 5 kg wash_dry charges 90,000 after 10% discount
      ✔ bug #7: amounts below 5 kg are not discounted
      ℹ tests 2
      ℹ pass 2
      ℹ fail 0

- Phiếu đã lưu sai trước đó:
  - Phiếu #4 (Chị Hạnh, 5 kg Giặt sấy, 100.000 đ — phiếu mẫu có sẵn) và phiếu #5 (tạo ra khi tái hiện lỗi, cũng 100.000 đ) **vẫn giữ nguyên 100.000 đ**, không tự động tính lại.
  - Ai quyết: cô Ba (chủ tiệm) trong `docs/change-request.md` mục 6 quy định "Phiếu đã ghi trước đây giữ nguyên giá, không coi là gấp. Dữ liệu cũ không được mất." Người nhận không tự sửa dữ liệu lịch sử để tránh trái yêu cầu và mất dữ liệu. Nếu tiệm muốn hoàn/điều chỉnh cho chị Hạnh thì cô Ba quyết định thủ công (ghi ở mục Rủi ro).
  - Bằng chứng: `docs/evidence/legacy-db-before-migration.txt` và `legacy-db-after-migration.txt` (hai phiếu 100.000 còn nguyên), ảnh `express-02-saved-gap.png` (phiếu #4/#5 vẫn 100.000 đ, không có chữ GẤP).

## Yêu cầu đổi: giặt gấp

- Đã đổi gì:
  - `server.js:12-22`: thêm cột `express INTEGER NOT NULL DEFAULT 0` khi tạo bảng mới; với DB cũ kiểm tra `PRAGMA table_info(orders)`, nếu thiếu cột thì `ALTER TABLE orders ADD COLUMN express INTEGER NOT NULL DEFAULT 0` (không UPDATE/DELETE dữ liệu cũ).
  - `server.js:60-68`: `calc(service, weight, express)` giảm 10% từ 5 kg trước, sau đó nếu `express` thì cộng 30% (`t = t + t * 0.3`), cuối cùng `Math.round`.
  - `server.js:95-97`: `POST /api/orders` đọc `express` (chỉ `true` mới bật, bỏ trống/false là false), lưu 0/1; `pickup_date = day(express ? 0 : 2)` (gấp hẹn hôm nay, thường +2 ngày).
  - `server.js:43-47`: phản hồi API (POST tạo phiếu, GET danh sách, POST đổi trạng thái) có thêm trường `express` kiểu boolean.
  - `src/App.jsx:13,61-64`: ô checkbox "Giặt gấp" trong form, reset về `false` sau khi lưu (`App.jsx:39`).
  - `src/App.jsx:24-31`: tạm tính cộng 30% sau giảm giá; dùng đúng phép tính như server (`preview - preview * 0.1`, rồi `preview + preview * 0.3`, `Math.round`) để màn hình luôn bằng số lưu, kể cả số lẻ (sửa thêm sau review, commit `30b49e3`).
  - `src/App.jsx:79` và `src/style.css:8-9`: thẻ phiếu hiện chữ **GẤP** màu đỏ khi `o.express`.
  - Test: `tests/express.test.js` (3 kg gấp = 78.000; 5 kg gấp = 117.000; thiếu `express` = false và hẹn +2 ngày; GET trả `express` boolean) và `tests/express-migration.test.js` (DB schema cũ giữ 100.000, `express=false`, ngày hẹn cũ; tạo phiếu gấp mới trên DB đã migrate). `npm test`: 7/7 pass (`docs/evidence/express-test-green.txt`, `review-fix-test-green.txt`).
- Dữ liệu cũ được giữ bằng cách nào, tôi đã thử ra sao:
  - Trước khi chạy bản mới trên dữ liệu cũ, đã dừng server cũ và chép `shop.db` ra `..\backups\shop-before-express.db`; hash SHA256 ghi trong `docs/evidence/legacy-db-backup.txt` (backup để ngoài repo vì repo không đẩy `.db`). Bản backup có 5 phiếu (id 1–5), schema 10 cột cũ.
  - Chạy bản mới trên chính `shop.db` cũ: so sánh `legacy-db-before-migration.txt` với `legacy-db-after-migration.txt` — cột `express` được thêm, 5 dòng cũ giữ nguyên `total`, `pickup_date`, `status`, và đều có `express = 0`; không bị tạo lại dữ liệu mẫu.
  - Tạo phiếu #6: 5 kg Giặt sấy gấp → tạm tính 117.000 đ (`express-01-preview-117000.png`), lưu báo `Đã lưu phiếu #6, thành tiền 117.000 đ`; thẻ #6 có chữ **GẤP**, hẹn trả 31/12/2026 (trong ngày), giá 117.000 đ (`express-02-saved-gap.png`).
  - Phản hồi API (`express-api-response.txt`): phiếu #6 có `"express": true`; các phiếu cũ có `"express": false`, tổng cũ 100.000 đ còn nguyên.
  - Test `tests/express-migration.test.js` cũng tự tạo DB schema cũ, khởi động server mới, kiểm tra dữ liệu cũ còn nguyên và insert gấp mới chạy đúng.
- Cách quay lại bản trước:
  - Code trước yêu cầu giặt gấp là commit `0ab191c` (sau khi đã sửa lỗi #7). Trên nhánh hiện tại có thể `git revert --no-edit 30b49e3 cd963e6` để bỏ phần giặt gấp và sửa review; hoặc nhanh hơn: `git checkout 0ab191c -- server.js src/App.jsx src/style.css` rồi `npm run build` (chạy lại `npm test`).
  - Muốn quay về đúng repo gốc trước mọi thay đổi: `git revert --no-edit 30b49e3 cd963e6 0ab191c` (hoặc `git reset --hard e4b4927` nếu chỉ làm cục bộ và chấp nhận mất 3 commit sau).
  - DB: code cũ vẫn chạy được trên DB đã migrate (cột `express` thừa có default 0, câu lệnh cũ không đụng tới). Nếu cần đúng ảnh chụp trước migration: chép `..\backups\shop-before-express.db` đè lại `shop.db` (sẽ mất các phiếu tạo sau thời điểm backup).

## Rủi ro và nợ kỹ thuật (chưa làm)

- **Giá và công thức bị lặp**: `server.js` (`calc`) và `src/App.jsx` (tạm tính) vẫn viết công thức riêng; gốc lỗi #7 là từ đây. Đã căn khớp phép tính nhưng chưa tách module dùng chung/test parity tự động; lần đổi giá sau phải sửa cả hai nơi.
- **`express` không phải boolean bị coi là false**: `server.js:95` dùng `b.express === true`, nên client gửi `"true"` hay `1` sẽ âm thầm thành không gấp. Yêu cầu chỉ nói `true`/`false` nên chưa đổi; nếu tích hợp nguồn khác nên trả 400 hoặc chuẩn hoá.
- **UI vẫn hiện tạm tính khi kg > 100**: server từ chối (`Số kg không hợp lệ`) nhưng preview vẫn tính cho mọi `w > 0`. Lỗi có từ trước, chưa sửa; nên thêm `max="100"`/chặn preview.
- **Thiếu test giao diện**: test hiện chỉ ở tầng API/server + migration, chưa có test trình duyệt cho checkbox, chữ GẤP, reset form hay preview–server; test gửi `weight` dạng số còn UI gửi chuỗi. Đã kiểm giao diện thủ công bằng ảnh `docs/evidence/`.
- **Migration có khe cạnh tranh**: nếu hai tiến trình server khởi động cùng lúc trên DB cũ, cả hai có thể cùng thấy thiếu cột rồi `ALTER`, một bên lỗi `duplicate column name` (chưa bọc try/catch). Chưa có bảng version schema hay tự động backup; quy trình hiện tại chép tay. Backup nằm ngoài repo nên nếu mất ổ đĩa thì chỉ còn hash trong evidence.
- **Harness test có khe cấp cổng**: `getFreePort()` lấy cổng rồi đóng trước khi spawn server (TOCTOU), hiếm khi đụng cổng bận gây flake; chưa thêm retry.
- **Seed DB trống vẫn có phiếu 5 kg / 100.000 đ**: phiếu mẫu Chị Hạnh cố ý mô phỏng dữ liệu cũ; người cài mới dễ tưởng lỗi #7 chưa sửa. Đã ghi chú trong README, chưa đổi seed để giữ ý định "dữ liệu cũ giữ giá".
- **Phiếu lịch sử sai giá (#4, #5) chưa điều chỉnh**: giữ nguyên theo yêu cầu cô Ba; nếu tiệm muốn hoàn/đổi giá cho chị Hạnh cần quyết định thủ công, app chưa có chức năng sửa giá phiếu.
- **Việc chưa làm của app**: in phiếu; báo cáo theo tháng/CSV đã bỏ theo commit gốc; `/api/report` chỉ tính doanh thu một ngày.

## Bằng chứng trong `docs/evidence/`

| Tệp | Nội dung |
|---|---|
| `bug-01-preview-90000.png` | Tái hiện lỗi #7: 5 kg Giặt sấy hiện Tạm tính 90.000 đ |
| `bug-02-saved-100000.png` | Tái hiện lỗi #7: sau khi lưu, phiếu #5 ghi 100.000 đ |
| `bug7-test-red.txt` | Test hồi quy #7 trượt trước khi sửa (`100000 !== 90000`) |
| `bug7-test-green.txt` | Test #7 xanh sau khi sửa |
| `express-01-preview-117000.png` | Form có checkbox Giặt gấp, 5 kg Giặt sấy gấp hiện Tạm tính 117.000 đ |
| `express-02-saved-gap.png` | Phiếu #6 lưu 117.000 đ, có chữ GẤP, hẹn trả trong ngày; phiếu cũ #4/#5 vẫn 100.000 đ, không GẤP |
| `express-api-response.txt` | Phản hồi `GET /api/orders` sau thay đổi (có trường `express`) |
| `express-test-green.txt` | Toàn bộ 7 test xanh sau yêu cầu giặt gấp |
| `review-fix-test-green.txt` | Toàn bộ 7 test xanh sau các sửa đổi review |
| `legacy-db-before-migration.txt` | Snapshot `shop.db` trước migration (10 cột, 5 phiếu cũ) |
| `legacy-db-after-migration.txt` | Snapshot `shop.db` sau migration (có cột `express`, dữ liệu cũ nguyên vẹn) |
| `legacy-db-backup.txt` | SHA256 của bản sao lưu `shop-before-express.db` |
