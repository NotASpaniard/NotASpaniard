# Đưa profile này lên GitHub

1. Sửa `config.json`: `theme` là `velkoz` (Hư Không), `lotus` (tranh in đầm sen), `dong-ho` (đầm sen nét phẳng) hoặc `night-city` (thành phố đêm); `username` là username GitHub của bạn, rồi tên, lời chào, liên kết và công nghệ.
   Mã icon là tên file trong simple-icons 12.4.0, ví dụ `openjdk`, `csharp`, `instagram`.
   Danh sách: https://cdn.jsdelivr.net/npm/simple-icons@12.4.0/icons/
2. Chạy `node scripts/build.mjs` (không cần `npm install`), rồi mở `preview.html` để xem thử.
   Đừng sửa trực tiếp `README.md`, lần build sau sẽ ghi đè.
3. Trên GitHub, tạo repo **public**, trống, có tên **trùng với username**.
4. Đẩy code lên (thay `USERNAME`):

   ```
   git init -b main
   git add .
   git commit -m "Profile README"
   git remote add origin https://github.com/USERNAME/USERNAME.git
   git push -u origin main
   ```

5. Mở tab **Actions**, đợi "Update profile pictures" chạy xong. Trước đó, hình banner và con rắn chưa hiện.

Sau đó hai hình này tự cập nhật mỗi 12 giờ. Nếu repo không có hoạt động trong 60 ngày, GitHub có thể tạm dừng lịch chạy. Khi đó vào tab Actions để bật lại.


