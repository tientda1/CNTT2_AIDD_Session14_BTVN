# Quản lý tiệm giặt

Phần mềm ghi đơn cho tiệm Giặt Là Cô Ba (React + Node.js + SQLite).

## Chạy

Cần Node.js 22.13 trở lên.

    npm install
    npm run build
    npm start

Mở http://localhost:4310 (đổi bằng biến môi trường `PORT`).

- `npm start` chạy `server.js`, phục vụ API và giao diện đã build trong `dist/`.
  Nếu chưa build, máy chủ báo "Chưa có giao diện. Chạy npm run build trước."
- `npm run dev` chạy Vite ở cổng 4311 (proxy `/api` sang 4310); cần chạy `npm start` song song để có API.
- `npm test` chạy bộ test trong `tests/` bằng `node --test` (dùng DB tạm, không đụng `shop.db`).
- Nếu môi trường đặt `NODE_ENV=production`, dùng `npm install --include=dev` để cài cả Vite.

Biến môi trường:

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `PORT` | `4310` | Cổng máy chủ HTTP |
| `DB_PATH` | `shop.db` trong thư mục dự án | Đường dẫn tệp SQLite |

## Chức năng

- Nhập đơn: tên khách, số điện thoại (10 số, bắt đầu bằng 0), số kg (lớn hơn 0 và tối đa 100), loại dịch vụ.
- Bảng giá mỗi kg: Giặt 15.000 đ, Giặt sấy 20.000 đ, Giặt ủi 30.000 đ.
- Giảm 10% cho đơn từ 5 kg (tính cả đúng 5 kg).
- Giặt gấp: ô đánh dấu trong form, cộng thêm 30% sau khi đã giảm giá; hẹn trả trong ngày.
  Đơn thường hẹn trả sau 2 ngày. Danh sách hiện chữ **GẤP** cho đơn gấp.
- Số tạm tính trên màn hình bằng thành tiền lưu vào phiếu.
- Trạng thái phiếu: Mới nhận → Đang giặt → Chờ trả → Đã trả; phiếu Mới nhận có thể Huỷ.
- Tìm kiếm theo tên khách hoặc số điện thoại, lọc theo trạng thái.
- Dòng "Hôm nay đã trả ... phiếu, thu ..." lấy từ `/api/report` (doanh thu các phiếu đã trả trong ngày).
  Chức năng xuất CSV cuối tháng đã bị bỏ.

## API

- `GET /api/orders?q=...&status=...`: danh sách phiếu, mới nhất trước.
- `POST /api/orders`: nhận JSON `{customer, phone, service, weight, express}`; `service` là `wash`, `wash_dry` hoặc `wash_iron`; `express` là `true`/`false`, bỏ trống là `false`.
  Phiếu trả về có các trường `id`, `customer`, `phone`, `service`, `weight`, `total`, `status`, `receivedDate`, `pickupDate`, `deliveredDate`, `express`.
- `POST /api/orders/:id/status`: đổi trạng thái theo đúng thứ tự hợp lệ ở trên (Huỷ chỉ từ Mới nhận).
- `GET /api/report?date=YYYY-MM-DD`: số phiếu và doanh thu đã trả trong ngày (mặc định hôm nay).

## Dữ liệu

Lưu trong SQLite `shop.db` (hoặc `DB_PATH`), bảng `orders`. Tệp `.db` không được đẩy lên git.

- Khi khởi động, máy chủ tự tạo bảng nếu chưa có và tự thêm cột `express` (mặc định 0) cho DB cũ.
- Dữ liệu cũ giữ nguyên giá đã lưu và được coi là không gấp (`express = false`).
- DB trống sẽ được tạo 4 phiếu mẫu; trong đó phiếu Chị Hạnh 5 kg giặt sấy 100.000 đ mô phỏng phiếu cũ trước khi sửa lỗi #7.

## Cấu trúc

- `server.js`: máy chủ HTTP, API, tính tiền, SQLite.
- `src/App.jsx`, `src/style.css`: giao diện React.
- `tests/`: test hồi quy lỗi #7, giặt gấp và migration dữ liệu cũ.
- `docs/`: phiếu báo lỗi, yêu cầu đổi, tài liệu bàn giao, nhật ký giao việc, ảnh/bằng chứng.

## Việc còn lại

- [ ] in phiếu
