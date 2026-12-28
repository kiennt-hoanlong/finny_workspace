# Tái hiện lỗi và bản thử cách chặn (26/12/2026)

Chạy trên Chrome thật (qua `pw`, một cửa sổ, hai thẻ chung cookie), backend thật và máy chủ của giao diện đã build từ nhánh `feature/TASK-1339/hai-nguoi-dung-chung-trinh-duyet` (f765b5f7, đã có US-13). A là `qc@mindra.vn` (Trưởng bộ phận QC), B là `quantri@mindra.vn` (Quản trị viên).

## 1. Lỗi hiện có

| Bước | Thao tác | Quan sát | Ảnh |
| --- | --- | --- | --- |
| 1 | Thẻ 1: A đăng nhập, mở Hồ sơ của tôi. Thẻ 2: A đăng xuất, B đăng nhập. Đưa thẻ 1 lên trước | Thẻ 1 vẫn hiện tên, email và dữ liệu của A; không lời gọi nào bị từ chối | `truoc-buoc-1-the-1-con-hien-nguoi-A-sau-khi-B-dang-nhap.png` |
| 2 | Thẻ 1: sửa Số điện thoại thành 0900000017, bấm Lưu | `PATCH /api/backend/me/profile` trả 200, màn hình báo "Đã lưu thông tin của bạn". Đọc lại bằng API: số điện thoại của **B** là 0900000017, của A không đổi. Góc phải vẫn là "TQ" của A, biểu mẫu thì đã là hồ sơ của B | `truoc-buoc-2-luu-o-the-1-ghi-vao-ho-so-cua-B.png` |
| 3 | Thẻ 1: bấm Tổng quan | `GET /api/backend/auth/session` trả 204 (phiên của B), trang mở, tên ở khung vẫn là của A | `truoc-buoc-3-the-1-dieu-huong-van-o-lai-duoi-ten-A.png` |

Số điện thoại của B đã được trả về giá trị cũ sau khi thử.

## 2. Bản thử cách chặn ở máy chủ

Chưa sửa code sản phẩm. Một proxy tạm (Node, cổng 3100) đứng trước máy chủ của giao diện và làm đúng phép so đề xuất ở plan: đọc `sub` trong cookie `access_token` và `refresh_token` của chính yêu cầu, so với header `x-session-user`; có cookie nào khác thì trả 409 `SESSION_USER_CHANGED`, không chuyển tiếp. Header được Playwright gắn theo từng thẻ bằng id mà thẻ đọc được lúc đăng nhập, thay cho phần giao diện chưa viết.

| Ca | Thao tác | Kết quả |
| --- | --- | --- |
| S1 | Sau khi đổi người, thẻ 1 (A) bấm Lưu | `PATCH /me/profile` 409; số điện thoại của B và của A không đổi. Giao diện chưa sửa hiện "Đã có lỗi xảy ra. Vui lòng thử lại" (`thu-nghiem-may-chu-tu-choi-lenh-ghi-giao-dien-chua-sua.png`) |
| S2 | Thẻ 1 bấm Tổng quan | `GET /auth/session` 409, hai lời đọc số đề nghị 409. Giao diện chưa sửa coi 409 là "không xác định" nên **vẫn mở trang** dưới tên A (`thu-nghiem-may-chu-tu-choi-loi-doc-giao-dien-chua-sua.png`): đây là chỗ phải sửa ở `readFailure` |
| S3 | Cùng một người: A đăng xuất rồi A đăng nhập lại ở thẻ 2; thẻ 1 bấm Lưu | 200, lưu vào hồ sơ của A, không bị từ chối |
| S4a | Như S3, xóa cookie `access_token` (token truy cập hết hạn) rồi thẻ 1 bấm Lưu | 401, `POST /api/auth/refresh` 204, gửi lại 200 |
| S4b | Thẻ 2 đổi sang B, xóa cookie `access_token`; thẻ 1 (A) bấm Lưu | 409 nhờ so với cookie refresh; không có lời đổi token nào; hai cookie của B giữ nguyên; thẻ của B sau đó tự đổi token và dùng tiếp |
| S5 | Thẻ 1 (A, đã lệch) mở menu tài khoản rồi bấm Đăng xuất | Hai lời đọc số đề nghị 409, `POST /api/auth/logout` 204, cookie bị xóa, thẻ 1 về `/login`. Thẻ 2 (B) ở lần điều hướng kế tiếp về `/login?reason=session-ended` |
| S6 | Thẻ 1 gửi tệp 20 MB (multipart) | Trình duyệt đọc được 409 (không phải lỗi mạng). Kiểm thêm với code đang có: tệp 1, 5, 20, 24 MB gửi tới route không nhận tệp đều đọc được 415 |
| S7 | F5 ở thẻ 1 | Thẻ tải lại dưới tên B |
| — | Thẻ 2 (B) điều hướng trong lúc đó | Mọi lời gọi 200 hoặc 204, không lời nào bị từ chối |

Token thật: cả hai token mang `sub` bằng `user.id` (chữ thường, dạng UUID) và cùng `sid`; token làm mới có thêm `jti`. Token truy cập sống 900 giây, token làm mới 43 200 giây.

Chưa thử: phần giao diện (màn che, nút), trang lấy lại từ bộ nhớ của trình duyệt, đường đi qua nginx, trả lời về trễ.
