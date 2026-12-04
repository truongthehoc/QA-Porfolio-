# Portfolio Nhiếp Ảnh Cá Nhân & Studio Admin CMS

Website portfolio nhiếp ảnh theo bố cục **Banner → About → Works** (phong cách **Novo Photographer White**), song ngữ **VIE / ENG**, kèm **Trang Quản trị Studio CMS** tại `/admin` đồng bộ thời gian thực trên trình duyệt và sẵn cấu trúc Repository để kết nối Supabase / REST Backend.

## Cấu trúc trang Portfolio (`/`)

- **Banner (`100vh`):** Khung ảnh tràn màn hình tự động chuyển cảnh + hiệu ứng Ken Burns, vòng tiến trình SVG và dải liên kết dọc bên trái.
- **About:** Ảnh chân dung cắt tròn, giới thiệu cá nhân song ngữ và 3 con số thống kê đếm tự động.
- **Works (`Latest Works` / `Tác phẩm mới nhất`):** Hai dải ảnh tự động chuyển động ngược chiều nhau, lọc theo thể loại, chế độ lưới, dải ảnh tràn viền cuối trang và Lightbox trình chiếu toàn màn hình.
- **Song ngữ VIE / ENG:** Nút gạt chuyển đổi ngay trên header.

## Trang Quản trị Studio CMS (`/admin`)

- **Đường dẫn:** `/admin` (hoặc bấm `Studio Admin` ở chân trang).
- **Tài khoản mặc định:** `admin@quanganh.photo` / `admin123` (có thể đổi mật khẩu và tạo thêm tài khoản trong mục **Người dùng**).
- **7 phân hệ quản trị:**
  1. **Dashboard:** Thống kê lượt truy cập 14 ngày, lượt xem tác phẩm, phân bổ thể loại, tỷ lệ VIE/ENG và nhật ký hoạt động.
  2. **Quản lý Banner:** Chọn ảnh nổi bật, sắp xếp thứ tự và tốc độ chuyển slide đầu trang.
  3. **Quản lý Tác phẩm:** Tải ảnh kéo-thả nhiều tệp, tự nhận diện khung hình, biên tập song ngữ VIE/ENG & EXIF, sắp xếp thứ tự.
  4. **Thể loại ảnh:** Thêm, sửa song ngữ, ẩn/hiện hoặc xóa thể loại ảnh.
  5. **About & Thương hiệu:** Thay ảnh chân dung, sửa tiểu sử, 3 chỉ số thống kê và thông tin liên hệ.
  6. **Người dùng:** Phân quyền (Chủ sở hữu / Biên tập viên / Xem báo cáo), đổi mật khẩu, khóa/mở khóa tài khoản.
  7. **Hệ thống & Backup:** Thiết lập ngôn ngữ mặc định, cấu hình endpoint API/Supabase, xuất file sao lưu `.json`, khôi phục từ file backup và reset về mặc định.

## Chạy dự án

```bash
npm install
npm run dev
```

Build bản phát hành:

```bash
npm run build
```
