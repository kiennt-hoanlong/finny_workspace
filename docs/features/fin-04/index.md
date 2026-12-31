# FIN-04 — Kết nối hệ thống

Đặc tả nguồn: thư mục `docs/r0-fin-04/` của kho tài liệu BA (`finny-tai-lieu-ba`), tag `v0.5.0`. Bản v1.15 ở [docs/product/release-0/fin-04/](../../product/release-0/fin-04/README.md) đã cũ, không dùng. Figma: file `QFsgFtKOpSwUUOUHnCF59t`, trang "R0 · FIN-04", node `1657:6722`.

Phân hệ làm bốn việc: gửi thông báo qua Lark, cho xem lại và gửi lại thông báo, cho mỗi người tự liên kết tài khoản Lark, và cho mở Finny ngay trong Lark.

## Stories

| Thứ tự | Story                         | Phạm vi                                                                                                                                           | Phụ thuộc | Status                                         |
| ------ | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | --------- | ---------------------------------------------- |
| 1      | US-01 Gửi thông báo qua Lark  | Hàng chờ gửi, tự gửi lại, tạm dừng khi Lark lỗi chung, người nhận khóa hoặc nghỉ việc, người nhận thay, báo quản trị viên, xóa sau 10 năm (UC-01) | –         | Backend xong; cảnh báo trang chủ chờ giao diện |
| 2      | US-02 Thông báo đã gửi        | Danh sách, tìm, lọc, sắp xếp, chi tiết, gửi lại một và nhiều dòng, dòng cảnh báo (UC-02)                                                          | US-01     | Xong                                           |
| 3      | US-03 Liên kết tài khoản Lark | Tự liên kết, đổi, gỡ; quản trị viên gỡ ở trang chi tiết người dùng (UC-03, FIN-01 mục 4.5)                                                        | US-01     | Xong                                           |
| 4      | US-04 Mở Finny trong Lark     | Tự đăng nhập, kiểm lại người mở, mở bản ghi từ nút trong tin (UC-04)                                                                              | US-03     | Xong                                           |

## Quyết định đã chốt

| Ngày       | Quyết định                                                                                                                               |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| 28/12/2026 | Làm theo đặc tả v0.5.0. Không đụng email mật khẩu tạm                                                                                    |
| 29/12/2026 | Tin của các phân hệ khác đi cả email và Lark, trừ các tin chỉ email mới chuyển được (bảng ở [operations.md](../../operations.md), mục 9) |
| 29/12/2026 | Kết nối Lark và các số cài đặt sẵn để trong biến môi trường, có lệnh kiểm tra `lark-check`                                               |
| 29/12/2026 | Nút "Gỡ liên kết Lark" ở trang chi tiết người dùng làm trong đợt này                                                                     |
| 29/12/2026 | Kiểm lại người mở chỉ so email, đúng như đặc tả                                                                                          |
| 29/12/2026 | Tin báo quản trị viên: tin gửi theo vai trò ghi vai trò, tin gửi đích danh ghi họ tên                                                    |
| 31/12/2026 | Tải lại trang trong Lark không phải một lần mở, nên không kiểm lại người mở. Quay về từ trang Lark khi liên kết cũng vậy                 |
| 31/12/2026 | Lark trên máy tính chỉ giữ một thẻ Finny: thẻ mới mở thì các thẻ cũ tự đóng, trừ thẻ đang nhập dở hoặc đang lưu                          |

## Code nằm ở đâu

| Phần                                                                         | Thư mục                                                                                           |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Gọi Lark (token, thẻ tin, tra người, đăng nhập, đăng xuất)                   | `finny_be/src/lark/`                                                                              |
| Kênh gửi, định tuyến, câu tin                                                | `finny_be/src/modules/notifications/`                                                             |
| Hàng chờ gửi và máy trạng thái                                               | `finny_be/src/modules/notifications/queue/`                                                       |
| Liên kết của từng người dùng (bảng `lark_links`)                             | `finny_be/src/modules/lark-accounts/`                                                             |
| API Thông báo đã gửi, mở bản ghi từ tin                                      | `finny_be/src/modules/sent-notices/`                                                              |
| API Liên kết tài khoản Lark                                                  | `finny_be/src/modules/lark-links/`                                                                |
| Đăng nhập khi mở trong Lark                                                  | `finny_be/src/modules/auth/lark-open.service.ts`, `finny_fe/server/auth-routes.ts`                |
| Hợp đồng dùng chung                                                          | `packages/shared/src/notice.ts`, `lark-link.ts`                                                   |
| Màn Thông báo đã gửi, cảnh báo tạm dừng ở trang chủ, trang mở bản ghi từ tin | `finny_fe/src/features/notice/`, `finny_fe/src/pages/sent-notices-page.tsx`, `lark-open-page.tsx` |
| Màn Liên kết tài khoản Lark, dòng nhắc ở trang chủ                           | `finny_fe/src/features/lark-link/`, `finny_fe/src/pages/lark-link-page.tsx`                       |
| Nút "Gỡ liên kết Lark" ở trang người dùng                                    | `finny_fe/src/features/user/use-remove-lark-link.ts`                                              |
| Mở Finny trong Lark ở trình duyệt của Lark                                   | `finny_fe/src/features/auth/use-lark-opening.ts`, `lark-client.ts`, `lark-visit.ts`               |

## Kiểm thử

| Bộ test                                                                                                                                                   | Phủ                                                                                                                                                                   |
| --------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `finny_be/test/notice-queue.e2e-spec.ts`                                                                                                                  | Vòng đời của một tin trên database thật, với giờ do test đặt: ví dụ 09:30 đến 09:45, "Lark ngừng 4 giờ", khóa và mở khóa, người nhận thay, gửi lại hai người cùng lúc |
| `finny_be/test/sent-notices.e2e-spec.ts`                                                                                                                  | Quyền xem theo pháp nhân, tìm và lọc, gửi lại, hai cảnh báo, mở bản ghi từ tin                                                                                        |
| `finny_be/test/lark-links.e2e-spec.ts`                                                                                                                    | Liên kết, đổi, gỡ, hai người cùng xác nhận một tài khoản, mã chỉ dùng một lần                                                                                         |
| `finny_be/test/lark-open.e2e-spec.ts`                                                                                                                     | Bảng "Cách đăng nhập theo vai trò", bốn điều kiện tự đăng nhập, kiểm lại người mở                                                                                     |
| `finny_fe/src/pages/sent-notices-page.test.tsx`, `lark-link-page.test.tsx`, `user-lark-link.test.tsx`, `lark-opening.test.tsx`, `lark-open-page.test.tsx` | Từng màn trên cả ứng dụng với máy chủ giả: câu chữ đúng đặc tả, hộp hỏi, câu báo, quyền                                                                               |
| Test đơn vị cạnh từng tệp                                                                                                                                 | Quy tắc chuyển trạng thái, câu tin đúng từng chữ, phân loại lỗi của Lark                                                                                              |

Mọi test thay Lark bằng bản giả. Việc còn phải thử tay trên Lark thật ghi ở mục dưới.

## Việc để lại

- Màn hình đã làm theo Figma bản 29/12/2026; đã mở thử trên trình duyệt máy tính với dữ liệu thử. Chưa thử trên điện thoại và trong ứng dụng Lark thật.
- Người chỉ có quyền "Xem" FIN-04 ở pháp nhân khác pháp nhân đang làm việc phải chuyển pháp nhân mới thấy mục Kết nối: menu xét quyền theo pháp nhân đang làm việc, như mọi màn khác.
- Thử trên Lark thật: nút "Mở trong Finny" ở Lark trên trình duyệt đã thử 29/12 (nút "mở trong Lark" cần máy có cài Lark, giữ như đặc tả); lệnh đăng xuất điện thoại Lark nhận, chưa xác nhận trên điện thoại; đổi tài khoản Lark trên cùng máy rồi mở lại Finny chưa thử.
- Tin của các phân hệ khác hiện ghi vào `notices` như tin dùng chung, không có mã sự kiện riêng và không có nút "Mở trong Finny" (đường dẫn nằm trong nội dung). Mỗi phân hệ truyền `event` khi ghi tin thì các phần này mới đầy đủ.
