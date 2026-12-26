# Tái hiện trước khi sửa (25/12/2026, develop 973c4ca)

Cách chạy: một file test tạm (Vitest, MSW) dựng đúng bảng `routes` của `finny_fe/src/router.tsx`, đăng nhập bằng người dùng mẫu không có ô quyền nào, rồi cho mọi lời gọi `/api/backend/*` và `/api/auth/refresh` trả 401, như khi phiên đã bị kết thúc ở máy chủ. File tạm đã xóa sau khi chạy. Chưa chạy trên app thật: Docker không chạy trong phiên /spec, nên chưa có ảnh chụp.

| Bước | Kết quả quan sát được |
| --- | --- |
| Đang ở `/`, bấm "Tổng quan" ở menu bên | Vẫn ở `/`, Trang chủ còn hiện. Khóa của vị trí (`location.key`) có đổi. Không có lời gọi API nào (TASK-1339, TASK-1335 lần bấm đầu) |
| Bấm "Đề nghị & duyệt" | Sang `/approvals`, hiện "Không tìm thấy trang" và nút "Về trang chủ". Không có lời gọi API nào (TASK-1335 lần bấm hai) |
| Menu bên của người không có ô quyền | Tổng quan, Đề nghị & duyệt, Tiền mặt, Tiền gửi, Mua hàng, Bán hàng, Công cụ dụng cụ, Tài sản cố định, Tiền lương, Thuế, Báo cáo: 10 mục sau đều chưa có route |
| Đăng nhập, mở `/catalogs`, sang `/`, đăng xuất, rồi Back | Đăng xuất về `/login` không câu báo. Back về `/login?next=%2Fcatalogs`: không có câu 6a, ô Email trống, Trang chủ không hiện lại |

Chưa tái hiện bằng chạy thật: TASK-1338 (câu riêng khi đổi vai trò), trang lấy lại từ bộ nhớ của trình duyệt (bfcache), token truy cập hết hạn. Các phần này mới đọc code.

## Tái hiện trên app thật (25/12/2026)

Backend, Postgres, Redis và Chrome thật, code develop 973c4ca, tài khoản qc@mindra.vn. Việc của quản trị viên gọi thẳng API; mốc 31 phút dựng bằng cách dời thời điểm của dòng phiên trong database.

| Bug | Lần bấm | Kết quả hiện tại | Ảnh |
| --- | --- | --- | --- |
| TASK-1339 | 1. Tổng quan | Vẫn ở `/`, không có câu báo | truoc-TASK-1339-lan-1.png |
| TASK-1339 | 2. Danh mục | Vẫn mở `/catalogs`, không có câu báo | truoc-TASK-1339-lan-2.png |
| TASK-1339 | 3. Một mục trong Danh mục (có gọi API) | Về đăng nhập, câu chung | truoc-TASK-1339-lan-3.png |
| TASK-1335 | 1. Tổng quan | Vẫn ở `/`, không có câu báo | truoc-TASK-1335-lan-1.png |
| TASK-1335 | 2. Đề nghị & duyệt | `/approvals`, "Không tìm thấy trang" | truoc-TASK-1335-lan-2.png |
| TASK-1338 (gỡ vai trò) | 1. Tổng quan | Vẫn ở `/`, không có câu báo | truoc-TASK-1338-lan-1.png |
| TASK-1338 (gỡ vai trò) | 2. Danh mục | Vẫn mở `/catalogs`, không có câu báo | truoc-TASK-1338-lan-2.png |
| TASK-1338 (gỡ vai trò) | 3. Một mục trong Danh mục (có gọi API) | Về đăng nhập, câu chung thay vì câu đổi vai trò; Email giữ | truoc-TASK-1338-lan-3.png |

Trang Danh mục cũng không gọi API, nên lỗi không chỉ ở Trang chủ và trang 404.
