# Phố Viên

Web hẹn hò cho sinh viên Đại học Mỏ - Địa chất và Học viện Tài chính, quanh phố Lê Văn Hiến, Hà Nội. Đang chạy tại https://phovien.toolswave.net.

![Bản đồ 3D khu Lê Văn Hiến](public/anh/phovien-1.jpg)

![Lướt thẻ, lượt thích, nhắn tin và hồ sơ trên điện thoại](docs/dien-thoai.jpg)

## Có gì

- Đăng nhập bằng mã 6 số gửi về email sinh viên, chỉ nhận email của hai trường.
- Hồ sơ tới 9 ảnh, ngành, môn đang học, buổi rảnh, chỗ hay ngồi. Nhắc bổ sung phần còn thiếu.
- Lướt thẻ, xem lượt thích, nhắn tin tức thời, nhãn dán vẽ riêng.
- Mỗi người trò chuyện với tối đa 5 người. Từ 3 người, đối phương được báo.
- Rủ hẹn ở quán giữa hai trường, xem đường đi bộ trên bản đồ 3D, mở bàn học chung.
- Báo cáo, chặn, trang quản trị, điều khoản, tự xoá tài khoản.

## Chạy ở máy

Cần Node.js 22.13 trở lên.

    git clone https://github.com/vungochaianh/phovien-dating.git
    cd phovien-dating
    npm install
    npm start

Mở http://localhost:3000. Khi chưa cài hộp thư gửi mã, mã xác thực in ra ở cửa sổ dòng lệnh và web chỉ mở được trên máy này. Muốn có hồ sơ mẫu thì chép `.env.example` thành `.env` rồi chạy lại.

Kiểm thử: `npm test`.

## Gửi mã về email thật

    npm run mail

Lệnh này hỏi hộp thư và mật khẩu, gửi thử một thư, rồi lưu vào `.env`. Gmail thường gửi được khoảng 500 thư mỗi ngày, nhiều hơn thì gửi từ tên miền riêng.

## Đưa lên mạng

Làm theo [HUONG-DAN-LEN-MANG.md](HUONG-DAN-LEN-MANG.md). Nếu tự dựng một bản, bạn là người chịu trách nhiệm với dữ liệu của người dùng: hãy đọc và sửa `server/terms.js` trước khi mở cho người khác.

## Cấu trúc

- `server/`: API, database SQLite, gửi mail, luật ghép đôi, kiểm thử
- `public/js/app.js`: giao diện; `map3d.js`: bản đồ 3D; `graph.js`: tìm đường đi bộ; `nhan.js`: nhãn dán
- `public/js/nganh.js`, `monhoc.js`: ngành và môn học; `catalog.js`: sở thích và các lựa chọn khác
- `public/js/campus.js`: toà nhà, cổng và sân của hai trường
- `scripts/build-map.mjs`: dựng lại bản đồ (`npm run map`)

Muốn dùng cho trường khác: đổi đuôi email trong `.env`, sửa tên trường, danh sách ngành, môn và dựng lại bản đồ.

## Đóng góp

Báo lỗi hoặc góp ý ở mục Issues. Khi gửi Pull Request, chạy `npm test` trước. Đừng đưa `.env`, thư mục `data/` hay thông tin sinh viên thật lên đây.

## Giấy phép

Mã nguồn: [MIT](LICENSE).

Dữ liệu bản đồ (`public/map.json`, `scripts/data/`) © OpenStreetMap contributors, Overture Maps Foundation (gồm Google Open Buildings, Microsoft ML Buildings), theo giấy phép [ODbL](https://opendatacommons.org/licenses/odbl/). Phông chữ Be Vietnam Pro, Dancing Script, Yeseva One theo giấy phép OFL.

Dự án do sinh viên làm, không phải sản phẩm chính thức của hai trường.
