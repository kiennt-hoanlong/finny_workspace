# Kế hoạch kiểm thử: FIN-21 Nhật ký và kiểm toán

Đặc tả đối chiếu: `finny-tai-lieu-ba/docs/r0-fin-21/` (13 tệp: `00-tong-quan.md` đến `11-su-co-sua-du-lieu.md`, `quy-tac.md`), `docs/r0-nhom-nghiep-vu.md`, `docs/r0-fin-04/QUY-UOC-GIAO-DIEN-CHUNG.md`, bản `9fdb4da` (29/12/2026, sau release v0.5.0). Lần sửa gần nhất của thư mục `r0-fin-21`: `0e00af5` (28/12/2026, đặc tả v2.44).
Chiến lược kiểm thử: `finny-claude-kit/claude/skills/test-plan/references/test-strategy.md`, bản `5470ed6`.
Trạng thái: chủ dự án duyệt ngày 30/12/2026. Danh sách story ở mục 1 đã thành 15 story ở [index.md](index.md).
Thời gian: chưa có ngày bắt đầu và ngày kết thúc, chờ chủ dự án chốt cùng thứ tự làm.

## 1. Phạm vi

Mười một chức năng của đặc tả (FIN-21-UC-01 đến UC-11) chia thành 15 story. Cột "Đã có trong code" ghi theo lần rà code ngày 30/12/2026 trên `develop` bản `3b1310e7` (đọc tĩnh, chưa chạy app).

| Story (đề xuất) | Chức năng của đặc tả | Có màn hình | Có route | Mức rủi ro | Đã có trong code |
| --- | --- | --- | --- | --- | --- |
| US-01 Ghi nhật ký: phần còn thiếu so với đặc tả mới | UC-01: thao tác Đăng xuất, số cá nhân đọc ra ở dạng che, loại đối tượng của dòng không gắn bản ghi, câu E1 (loại đối tượng Tệp đính kèm và Liên kết tệp thuộc US-06 đến US-10) | Không | Không (đổi nơi ghi) | Cao (5.0) | Phần ghi đã xong ở FIN-01 US-01 (TASK-1130). Chưa có thao tác Đăng xuất trong `EAuditAction` |
| US-02 Màn Nhật ký truy cập | UC-02: danh sách, 10 ô lọc, chi tiết dòng, bảng so sánh, mục menu | Có | Có | Vừa (3.65) | Chưa có route và màn hình. Bảng `audit_logs` đã đủ cột |
| US-03 Xuất nhật ký | UC-04 | Có (nút và hộp hỏi) | Có | Vừa (2.8) | Chưa có. Có sẵn cách dựng tệp Excel ở máy chủ của sổ FIN-13 |
| US-04 Lịch sử thay đổi dùng chung | UC-03: dòng thời gian, bảng so sánh, bản ghi con, khung bên phải ở màn Nhật ký, bản ghi đã xóa | Có | Có | Cao (4.25) | Một phần: `RecordHistoryService` và `RecordHistoryPanel` cho 6 loại bản ghi (người dùng, vai trò, pháp nhân, phòng ban, hồ sơ nhân viên, tài khoản kế toán); bút toán và kỳ có lịch sử riêng |
| US-05 Lịch sử thay đổi cho từng loại bản ghi còn lại | UC-03 áp cho đối tác, bút toán, kỳ, nguồn tiền và các danh mục FIN-02 | Có | Có | Cao (4.25) | Chưa có cho đối tác và phần lớn danh mục |
| US-06 Đính kèm tệp vào bút toán và đối tác | UC-05: tải lên, loại hồ sơ, ghi chú, lý do, tệp trùng, hạn lưu trữ, sửa thông tin tệp (A3) | Có | Có | Cao (4.45) | Một phần: `stored_files`, GCS, mã kiểm tra tệp, gắn và sửa tệp của bút toán. Chưa có liên kết tệp cho đối tác, hộp báo trùng ba nút, hạn lưu trữ |
| US-07 Xem, tải tệp và tệp không đọc được | UC-06: danh sách tệp, mở, tải, nhãn số bản ghi, mục Tệp đã gỡ, Gắn bản sao | Có | Có | Cao (4.0) | Một phần: mở tệp của bút toán. Chưa có nhãn Không đọc được, Gắn bản sao |
| US-08 Gỡ tệp | UC-07 | Có | Có | Vừa (3.0) | Một phần: gỡ tệp của bút toán kèm lý do. Chưa có cho đối tác |
| US-09 Kho tệp: theo dõi và đưa vào lưu trữ | UC-08 luồng thứ nhất: danh sách, lọc, tình trạng lưu trữ, Đưa vào lưu trữ, tự lưu trữ khi khóa kỳ, Xuất Excel | Có | Có | Vừa (3.0) | Chưa có. `findFilesOfPeriodOnly` đã sẵn cho việc tự lưu trữ khi khóa kỳ, chưa nơi nào gọi |
| US-10 Hủy tệp đã qua hạn | UC-08 luồng hủy tệp | Có | Có | Vừa (3.75) | Chưa có |
| US-11 Xác nhận thay đổi nhạy cảm: đối chiếu với đặc tả mới | UC-09 | Có | Có | Cao (4.35) | Đã làm ở FIN-02 US-03, US-04, US-05 (module `approvals`, màn `ceo-approvals`), theo đặc tả một tệp cũ. Story này chỉ sửa chỗ lệch so với `09-xac-nhan-thay-doi-nhay-cam.md` |
| US-12 Sự cố sửa dữ liệu | UC-11: mở sự cố, chặn hai việc, kết luận, xác nhận, trả lại, mốc mới, Tổng giám đốc thay | Có | Có | Vừa (3.85) | Một phần: FIN-13 mở sự cố suy ra từ lần kiểm sổ (`LedgerIncidentsService`), sự cố tự đóng khi lần kiểm sau khớp. Chưa có bảng sự cố, kết luận, xác nhận, màn hình |
| US-13 Kiểm chuỗi nhật ký hằng đêm | UC-01 luồng kiểm hằng đêm, A11; xóa theo hạn lưu | Không | Không (việc chạy 23:30) | Cao (5.0) | Hàm `findBrokenAuditLine` có, chưa có việc chạy. Xóa theo hạn lưu 02:00 đã có |
| US-14 Báo cáo ngoại lệ: lập và lưu báo cáo | UC-10 bước 1, A1, A9, năm mục cố định | Không | Không (việc chạy 00:30 ngày 01) | Cao (4.1) | Một phần: việc chạy hằng tháng gửi email các dòng cho Tổng giám đốc; bảng `monthly_report_runs` chỉ ghi đã gửi, chưa lưu nội dung |
| US-15 Báo cáo ngoại lệ: xem, xác nhận đã xem, in | UC-10 bước 3 đến 5, A3 đến A8; điều kiện khóa kỳ (g) của FIN-02 | Có | Có | Vừa (3.85) | Chưa có. Điều kiện (g) của khóa kỳ đang để Đạt cố định |

Ngoài phạm vi của kế hoạch này:

| Phần | Lý do | Nơi nhận |
| --- | --- | --- |
| 15 tin Lark ở bảng Tin do FIN-21 gửi (`quy-tac.md`, mục Tin do FIN-21 gửi) | FIN-04 chưa có trong code; TASK-1399 ghi "Phần gửi tin Lark ở 09, 10, 11 chờ FIN-04 (TASK-1404)"; README của repo BA, quy ước 2 | Story riêng "Tin Lark của FIN-21", mở khi TASK-1404 xong. Mỗi story ở trên ghi dòng tin của mình vào `out_of_scope` kèm story này |
| Email | TASK-1399: "Không làm phần gửi email"; README repo BA: QC không kiểm email. Email đang có (yêu cầu xác nhận, báo cáo hằng tháng) giữ chạy, không gỡ | Không có |
| Trình duyệt Edge, Safari | Chủ dự án chỉ cam kết Chrome | Không có |

## 2. Điểm rủi ro

Chấm theo mục 6 của chiến lược: Nghiệp vụ 35%, Tần suất 25%, Phụ thuộc 25%, Dữ liệu 15%. Điểm do dev chấm, chủ dự án sửa được.

| Chức năng | Nghiệp vụ | Tần suất | Phụ thuộc | Dữ liệu | Điểm | Mức |
| --- | --- | --- | --- | --- | --- | --- |
| UC-01 Ghi nhật ký và kiểm chuỗi hằng đêm | 5 | 5 | 5 | 5 | 5.0 | Cao |
| UC-05 Đính kèm tệp | 5 | 5 | 4 | 3 | 4.45 | Cao |
| UC-09 Xác nhận thay đổi nhạy cảm | 5 | 3 | 5 | 4 | 4.35 | Cao |
| UC-03 Lịch sử thay đổi | 4 | 4 | 5 | 4 | 4.25 | Cao |
| UC-10 Lập báo cáo ngoại lệ | 5 | 2 | 5 | 4 | 4.1 | Cao |
| UC-06 Xem và tải tệp | 4 | 5 | 3 | 4 | 4.0 | Cao |
| UC-10 Xem và xác nhận đã xem báo cáo | 5 | 2 | 4 | 4 | 3.85 | Vừa |
| UC-11 Sự cố sửa dữ liệu | 5 | 1 | 5 | 4 | 3.85 | Vừa |
| UC-08 Hủy tệp | 5 | 1 | 4 | 5 | 3.75 | Vừa |
| UC-02 Tra cứu nhật ký | 4 | 3 | 3 | 5 | 3.65 | Vừa |
| UC-07 Gỡ tệp | 3 | 3 | 3 | 3 | 3.0 | Vừa |
| UC-08 Theo dõi và đưa vào lưu trữ | 3 | 2 | 4 | 3 | 3.0 | Vừa |
| UC-04 Xuất nhật ký | 3 | 2 | 2 | 5 | 2.8 | Vừa |

Ba chức năng mức Vừa vẫn viết case đồng thời và case lỗi phụ thuộc như mức Cao, vì hậu quả không đảo ngược được hoặc chặn việc khóa kỳ: Hủy tệp, Sự cố sửa dữ liệu, Xác nhận đã xem báo cáo.

## 3. Ma trận quyền

Ô quyền của hàng FIN-21 đã có trong `packages/shared/src/permission.ts`: `view`, `create` (chưa việc nào dùng), `update`, `delete`, `export`. Mặc định: Kế toán có Xem; Kế toán trưởng có Xem, Sửa, Xóa, Xuất dữ liệu; Tổng giám đốc có Xem (khóa cứng bật); Quản trị khóa cứng tắt (`00-tong-quan.md`, bảng dữ liệu nạp sẵn).

Route chưa có trong code: tên ở cột Route là dự kiến, `/plan` của từng story chốt. Mã lỗi ghi theo cách các route hiện có trả về.

### 3.1 Việc xét theo ô quyền của FIN-21

| Thao tác | Route (dự kiến) | Ô quyền cần | Đủ quyền | Chỉ Xem | Thiếu Xem | Không ô nào | Pháp nhân khác |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Mở màn Nhật ký, lọc, mở chi tiết dòng | `GET /audit-logs`, `GET /audit-logs/:seq` | FIN-21 Xem | 200 | 200 | 403, một dòng Bị từ chối | 403, mục menu ẩn, mở thẳng hiện câu UC-02 E1, một dòng Bị từ chối | 200, không có dòng của pháp nhân mình không có Xem (UC-02 A1); số thứ tự của dòng đó hiện câu E4 |
| Xem giá trị trước, giá trị sau của một dòng | cùng route chi tiết | FIN-21 Xem và Xem ở phân hệ của dòng, tại pháp nhân của dòng | Có giá trị | Dòng của phân hệ không có Xem: ẩn, hiện MSG-CHUNG-56 (UC-02 E5) | 403 | 403 | Dòng Dùng chung xét tại pháp nhân đang làm việc |
| Xuất nhật ký | Lượt xuất chạy nền; các route ghi ở `plan.md` của US-03 | FIN-21 Xem và Xuất dữ liệu | 200, một dòng Xuất | 403, nút ẩn (UC-04 A1) | 403 | 403 | Tệp chỉ gồm dòng người xuất được thấy; hai cột giá trị để trống với dòng không mở được (UC-04 A2) |
| Mở màn Kho tệp, lọc, tìm, mở tệp | `GET /file-store`, `GET /file-store/:id/content` | FIN-21 Xem | 200 | 200 | 403, một dòng Bị từ chối | 403, mục menu ẩn, mở thẳng hiện câu UC-08 E1, một dòng Bị từ chối | Chỉ tệp của pháp nhân đang làm việc và tệp dùng chung |
| Đưa vào lưu trữ | `POST /file-store/archive` | FIN-21 Xem và Sửa | 200 | 403, nút ẩn (UC-08 E1) | 403 | 403 | Tệp của pháp nhân khác trong danh sách gửi thẳng: không đổi gì |
| Hủy tệp | `POST /file-store/destroy` | FIN-21 Xem và Xóa | 200 | 403, nút ẩn (UC-08 A4) | 403 | 403 | Như trên |
| Xuất danh sách Kho tệp | `POST /file-store/export` | FIN-21 Xem và Xuất dữ liệu | 200, một dòng Xuất | 403, nút ẩn (UC-08 A1) | 403 | 403 | Chỉ tệp trong phạm vi |
| Mở dòng nhật ký từ sự cố Lệch chuỗi nhật ký | nút ở chi tiết sự cố | FIN-21 Xem | Nút hiện | Nút hiện | Nút ẩn | Nút ẩn | Không áp dụng |

Ca riêng của Finny cho mọi route ghi ở bảng trên (mục 3 của chiến lược): thiếu ô Xem; `x-company-id` lệch (409 `WORKING_COMPANY_CHANGED`, câu UC-08 E11); pháp nhân đang làm việc ngừng hoạt động (câu UC-08 E2, màn Nhật ký và Kho tệp vẫn xem được); người đã nghỉ việc; vai trò đổi giữa phiên. Quản trị viên mở thẳng đường dẫn: câu "Vai trò Quản trị không xem, không sửa số liệu kế toán…" (UC-02 E1, UC-08 E1).

### 3.2 Việc xét theo ô quyền của phân hệ của bản ghi

| Thao tác | Ô quyền cần | Người có ô | Người thiếu ô | Người ở pháp nhân khác |
| --- | --- | --- | --- | --- |
| Xem phần Lịch sử thay đổi trong trang chi tiết | Xem ở phân hệ của bản ghi, tại pháp nhân của bản ghi; bản ghi dùng chung xét tại pháp nhân đang làm việc | Thấy các mốc | Phần Lịch sử thay đổi không hiện; route trả 403 | Không mở được trang chi tiết |
| Xem lịch sử từ màn Nhật ký ("Xem lịch sử bản ghi") | FIN-21 Xem | Thấy các mốc; giá trị trước, sau theo quyền ở phân hệ của mốc (UC-03 E3) | 403 | Chỉ các mốc của pháp nhân mình được thấy |
| Xem, tải tệp của bản ghi | Xem ít nhất một bản ghi mà tệp gắn tới, kể cả ở mục Tệp đã gỡ | 200 | Mở thẳng đường dẫn: câu UC-06 E2, một dòng Bị từ chối | Tệp dùng chung gắn bản ghi của pháp nhân khác: dòng "và N bản ghi bạn không có quyền xem" |
| Mở tệp Excel nhập bù, tệp Excel gốc của lượt nhập đối tác, giấy tờ ngân hàng của đề nghị | Theo `quy-tac.md`, mục Quyền xem và tải tệp, ba dòng ngoại lệ | 200 | Kho tệp hiện tên tệp, không có nút mở; mở thẳng: câu UC-06 E2 | Như người thiếu ô |
| Thêm tệp, sửa thông tin tệp, gỡ tệp ở bút toán nháp | FIN-13 Sửa | Được | Nút không hiện; gửi thẳng 403 | 403 |
| Thêm tệp, gỡ tệp ở bút toán đã ghi sổ, kỳ chưa khóa | FIN-13 Sửa, hủy bút toán đã ghi sổ; lý do bắt buộc | Được | Nút không hiện (UC-05 A1); gửi thẳng 403 | 403 |
| Thêm tệp, sửa thông tin tệp, gỡ tệp ở đối tác | FIN-03 Sửa | Được | Nút không hiện; gửi thẳng 403 | Không áp dụng, đối tác dùng chung |
| Gắn bản sao cho tệp Không đọc được | Sửa ở phân hệ của bản ghi, kể cả chứng từ đã ghi sổ, đã hủy, kỳ đã khóa | Được | Nút không hiện | 403 |

### 3.3 Việc xét theo vai trò đang giữ, không theo ô quyền

| Thao tác | Ai làm được | Người khác gửi thẳng |
| --- | --- | --- |
| Mở mục "Xác nhận của Tổng giám đốc" | Người giữ vai trò Tổng giám đốc ở bất kỳ pháp nhân nào; người đã gửi ít nhất một yêu cầu | Mục không hiện trên menu |
| Xác nhận, Từ chối một yêu cầu | Tổng giám đốc đang hoạt động của pháp nhân của yêu cầu, khác người đề nghị; Tổng giám đốc thay khi pháp nhân không còn Tổng giám đốc hoặc người đề nghị là người duy nhất quyết được | MSG-CHUNG-01, một dòng Bị từ chối (UC-09 E8) |
| Rút đề nghị | Người đề nghị, khi còn Chờ xác nhận, trừ đề nghị về nguồn tiền | "Chỉ người đề nghị rút được yêu cầu này"; đề nghị về nguồn tiền: MSG-CHUNG-01 (UC-09 E4) |
| Mở báo cáo ngoại lệ, In | Tổng giám đốc của pháp nhân; Tổng giám đốc thay | Câu UC-10 E1 |
| Xem phần xác nhận của báo cáo | Kế toán trưởng của pháp nhân (UC-10 A7) | Câu UC-10 E1 |
| Xác nhận đã xem báo cáo | Người nhận báo cáo, một lần, kể cả khi pháp nhân ngừng hoạt động (A8) | MSG-CHUNG-01, một dòng Bị từ chối (UC-10 E4) |
| Mở màn Sự cố sửa dữ liệu | Kế toán trưởng hoặc Tổng giám đốc tại pháp nhân của sự cố; Tổng giám đốc Hoàn Long xem sự cố của Mindra (chỉ xem); Tổng giám đốc thay | MSG-CHUNG-01, một dòng Bị từ chối (UC-11 E4) |
| Lưu kết luận | Kế toán trưởng; không còn thì Tổng giám đốc; không còn cả hai thì Tổng giám đốc thay | MSG-CHUNG-01 |
| Xác nhận kết luận, Trả lại | Tổng giám đốc của pháp nhân, khác tài khoản đã kết luận; Tổng giám đốc thay | MSG-CHUNG-01; cùng tài khoản: câu UC-11 E5 |

Ô chưa có câu trả lời trong đặc tả: xem mục 8, issue #132.

## 4. Danh mục phải kiểm

Các điểm kiểm dùng chung cho nhiều story, để mỗi file TC không nghĩ lại. Mỗi dòng dẫn nơi ghi trong đặc tả.

| Nhóm | Điểm kiểm | Áp dụng cho story |
| --- | --- | --- |
| Giao diện | Danh sách 50 dòng mỗi trang, mới nhất ở trên; lọc không ra hiện "Không tìm thấy kết quả phù hợp"; danh sách chưa có gì hiện câu riêng của từng màn (Quy ước giao diện chung, mục 2) | US-02, US-09, US-11, US-15, US-12 |
| Giao diện | Ô ngày: gõ tay cập nhật khi Enter hoặc rời ô; sai định dạng MSG-CHUNG-16; từ ngày sau đến ngày hiện câu chuẩn của FIN-01, giữ kết quả cũ | US-02, US-04, US-10 |
| Giao diện | Ô chữ nhiều dòng: 1.000 ký tự (ghi chú tệp, ghi chú báo cáo, Kết luận) và 500 ký tự (các ô còn lại); dán quá dài cắt và hiện MSG-CHUNG-20; gửi thẳng quá dài MSG-CHUNG-21, mã lỗi riêng (`00-tong-quan.md`, Yêu cầu chung dòng 11; bài học L-034) | US-06, US-08, US-10, US-11, US-15, US-12 |
| Giao diện | Nút Tải lên, Xuất, Xuất Excel, Gắn bản sao, Đưa vào lưu trữ, Hủy tệp, Xác nhận đã xem: bấm xong mờ và đổi chữ "Đang xử lý…" (Yêu cầu chung dòng 10) | US-03, US-06, US-07, US-09, US-10, US-15 |
| Giao diện | Hộp xác nhận: nút việc và nút "Không"; Esc như "Không"; hộp báo trùng tệp là hộp chọn phương án, Esc như "Bỏ qua tệp này"; hộp việc nặng không dựng bằng form (L-020); màu nút theo hậu quả (L-016) | US-03, US-06, US-08, US-09, US-10, US-11, US-15, US-12 |
| Giao diện | Rời biểu mẫu đã nhập hỏi MSG-CHUNG-37 ở Hủy, Esc, đổi menu, Back, Forward; dùng `useFormLeave`, `LeaveGuard` (L-030, L-031) | US-06, US-07, US-10, US-12 |
| Giao diện | Ba trạng thái của mỗi lần đọc: đang chờ, lỗi kèm "Tải lại", dữ liệu; đọc lại lỗi không thay màn đang có dữ liệu; dùng `useKeptRead`, `ReadGateDialog` (L-029, L-039) | Mọi story có màn hình |
| Chức năng | Mỗi lệnh ghi đúng số dòng nhật ký của `quy-tac.md`, mục Nhật ký của việc trên tệp; bị chặn thì không có dòng, trừ dòng Bị từ chối | US-06 đến US-12 |
| Chức năng | Hai người cùng làm: lần sau nhận MSG-CHUNG-04, không ghi dòng nhật ký lần hai; riêng Tệp đính kèm, kỳ vừa khóa MSG-CHUNG-06, đối tác vừa Đã gộp MSG-CHUNG-05 (Yêu cầu chung dòng 9) | US-06 đến US-11, US-15, US-12 |
| Chức năng | Số bị che chỉ còn 4 chữ số cuối ở màn hình, lịch sử, tệp xuất; không có nút "Hiện"; dòng lương của bút toán che như FIN-13 (`quy-tac.md`, mục Quyền xem và xuất nhật ký) | US-02 đến US-05 |
| Chức năng | Thời gian theo giờ Việt Nam: cột Thời điểm, mốc ngày đầu tháng, mốc 01/01, hạn lưu trữ, "hôm nay" của bộ lọc 7 ngày (Yêu cầu chung dòng 1) | US-02, US-13, US-09, US-10, US-14 |
| Chức năng | Việc chạy theo lịch: đúng giờ, không có gì để làm, chạy hai lần liền, hỏng giữa chừng rồi chạy lại, lỡ thì chạy bù (Yêu cầu chung dòng 5) | US-13, US-11, US-14, US-15 |
| Phân quyền | Mỗi lần mở thẳng đường dẫn khi thiếu quyền ghi đúng một dòng Bị từ chối; đi từ menu tới nút không sinh dòng Bị từ chối nào (L-005) | US-02, US-07, US-09, US-15, US-12 |
| Phân quyền | Route nhận tệp có trong danh sách `FILE_UPLOAD_PATHS` của `finny_fe/server` và có test ở `server/app.test.ts` (L-007) | US-06, US-07, US-11 |
| Bề rộng cửa sổ | Bảng rộng cuộn ngang trong khung: Nhật ký (7 cột), Kho tệp (9 cột), bảng so sánh giá trị; hộp Hủy tệp liệt kê nhiều tệp; khung lịch sử bên phải ở 375 và 768 | US-02, US-04, US-09, US-10, US-15 |
| Ngôn ngữ | Mọi câu mới có ở tiếng Việt và tiếng Anh; tên thao tác, loại đối tượng, tên trường trong bảng so sánh, tình trạng lưu trữ, trạng thái sự cố đổi theo ngôn ngữ; `pnpm i18n:check` | Mọi story có màn hình |

## 5. Tài khoản và dữ liệu

Chưa xác minh trên môi trường dev: cột "Đã có chưa" ghi theo dữ liệu dựng sẵn mà file TC của FIN-02 US-05 đang dùng. Email ghi khi chạy `/release` đầu tiên.

| Loại tài khoản | Người | Pháp nhân | Vai trò | Đã có chưa |
| --- | --- | --- | --- | --- |
| Đủ quyền | Kế toán trưởng | Hoàn Long, Mindra | Kế toán, Kế toán trưởng | Có |
| Chỉ Xem | Kế toán | Hoàn Long | Kế toán | Có |
| Chỉ Xem, vai trò quyết định | Tổng giám đốc Hoàn Long | Hoàn Long | Tổng giám đốc | Có |
| Thiếu Xem | Một người giữ vai trò được bật ô Xuất dữ liệu của FIN-21 mà không bật ô Xem | Hoàn Long | Quản lý (bật thêm ô) | Chưa, tạo trước `/release` của US-02 |
| Không ô nào | Quản lý; Trưởng bộ phận nhân sự; Thủ quỹ | Hoàn Long | Quản lý; Nhân sự; Thủ quỹ | Có (Thủ quỹ: kiểm lại) |
| Quản trị (khóa cứng) | Quản trị viên | Hoàn Long, Mindra | Quản trị | Có |
| Pháp nhân khác | Giám đốc Mindra | Mindra | Tổng giám đốc | Có |
| Kiêm nhiệm | Quản trị viên giữ thêm Quản lý ở Mindra | Mindra | Quản trị, Quản lý | Kiểm lại |
| Người đề nghị không còn hoạt động | Một Kế toán bị khóa sau khi gửi yêu cầu | Hoàn Long | Kế toán | Tạo trong case |

Dữ liệu dựng sẵn cần có trước khi kiểm (test e2e tự tạo; kiểm trên trình duyệt thì dựng bằng tay hoặc seed):

- Nhật ký: ít nhất 51 dòng trong 7 ngày gần nhất, đủ các thao tác có nhãn cảnh báo (Xóa, Hủy, Mở lại, Bị từ chối, Khóa tạm, Khóa khẩn), một dòng Hệ thống, một dòng Dùng chung, một dòng có Pháp nhân liên quan, một dòng của bản ghi đã xóa.
- Tệp: một bút toán nháp, một bút toán đã ghi sổ ở kỳ chưa khóa, một bút toán ở kỳ đã khóa, một bút toán Đã hủy, một đối tác chưa gộp và một đối tác Đã gộp; một tệp dùng chung gắn đối tác và hai bút toán của hai pháp nhân; một loại chứng từ có số năm lưu 0.
- Hủy tệp: tệp có hạn lưu trữ đã qua. Hạn sớm nhất của dữ liệu thật là sau năm 2035, nên case chạy bằng giờ giả ở test e2e; trên trình duyệt cần dữ liệu dựng thẳng trong database thử.
- Báo cáo ngoại lệ và sự cố: lập báo cáo và mở sự cố bằng giờ giả ở test e2e; trên trình duyệt cần lệnh chạy việc theo lịch bằng tay ở môi trường dev.

## 6. Bảng dùng chung và bộ hồi quy

Tìm bằng cách đọc import, schema và các ghi chú "chờ FIN-21" trong code. Case lấy từ file TC cũ, không viết mới.

| Chức năng đã xong | Dùng chung gì với FIN-21 | Mức rủi ro | Case hồi quy |
| --- | --- | --- | --- |
| FIN-01 US-01 Nhật ký truy cập (phần ghi) | Bảng `audit_logs`, `AuditLogService.record`, chuỗi mã kiểm tra, trigger chỉ ghi thêm, mã hóa số cá nhân | Cao | TC-01: H01 đến H09, E01, E03, E04, E05, R02, R03, R06, H10, H11 |
| FIN-01 US-03 Kiểm quyền và chuyển pháp nhân | Đoạn đọc ô quyền, `x-company-id`, dòng Bị từ chối | Cao | TC-03: luồng chính, một case thiếu ô Xem, một case `x-company-id` lệch (chọn mã ở `/plan` của US-02) |
| FIN-01 US-08 Vai trò, ma trận quyền | Hàng FIN-21 của ma trận, khóa cứng ô Xem của Tổng giám đốc, chữ giải thích từng ô | Vừa | TC-08: các case của ô khóa cứng FIN-21 và TASK-1513, TASK-1514 |
| FIN-01 US-06, US-07, US-08, US-09 Lịch sử thay đổi của người dùng, pháp nhân, phòng ban, vai trò, hồ sơ nhân viên | `RecordHistoryService`, `RecordHistoryPanel`, 20 mốc và "Xem thêm" | Cao | Các case lịch sử thay đổi của TASK-1358 trong TC-06, TC-07, TC-08, TC-09 của FIN-01; TC-lien-story của FIN-01: X1 |
| FIN-01 US-16 Thiếu quyền thì về Trang chủ | Cách xử lý mở thẳng đường dẫn khi thiếu quyền; UC-02 E1 và UC-08 E1 ghi câu hiện tại chỗ | Cao | TC-16: H01, H03, E01, E05 |
| FIN-01 US-13 Kiểm lại phiên khi điều hướng | `SessionGate`, test "every page after login" | Vừa | `src/router.session.test.tsx`; TC-13: luồng chính |
| FIN-01 US-09 Báo cáo hằng tháng gửi email | `monthly-report-job.service.ts`, `composeReportLines`, `monthly_report_runs` | Cao | TC-09 của FIN-01: các case của báo cáo hằng tháng (chọn mã ở `/plan` của US-14) |
| FIN-02 US-03, US-04, US-05 Xác nhận của Tổng giám đốc | Module `approvals`, màn `ceo-approvals`, hộp gửi chung, nhắc lại 08:00 | Cao | TC-03 của FIN-02: H31, H32, H36, H41, E41, R50, R52, R53, R94, H109, E98 |
| FIN-02 US-05 Khóa và mở lại kỳ | Điều kiện (g) báo cáo ngoại lệ và (h) sự cố; Kiểm tra sổ mở sự cố; liên kết "Mở sự cố sửa dữ liệu"; tự lưu trữ tệp khi khóa kỳ | Cao | TC-05 của FIN-02: H25, H26, H35, E32, E37, E38, E39, E51, E52, R28, R38 |
| FIN-02 US-06, US-08, US-09 | Các dòng của báo cáo ngoại lệ đang ở mục "Chờ FIN-21" của `docs/features/fin-02/index.md` | Vừa | Luồng chính của từng story |
| FIN-03 US-07 Phân quyền, nhật ký và che số | Dòng nhật ký của đối tác, số che 4 chữ số cuối, nút "Hiện" ghi dòng Hiện | Cao | TC-07 của FIN-03: H04, H05, H06, H07, H08, H09, E06, R05 |
| FIN-13 Bút toán: tệp đính kèm | `journal_entry_attachments`, `journal-attachments.service.ts` (gắn, gỡ, sửa, mở), `AttachmentPicker` | Cao | FIN-13 chưa có thư mục `docs/features/fin-13` nên chưa có file TC: chạy lại bộ test e2e và test frontend của tệp đính kèm bút toán |
| FIN-13 Kiểm sổ hằng đêm, tính lại số dư | `LedgerIncidentsService`, `balance-recalculation.service.ts`, `LedgerIncidentBanner` | Cao | Như trên: bộ test e2e của kiểm sổ và tính lại số dư. Liên quan TASK-1310, TASK-1398 của anh Kiên |
| Tải tệp dùng chung | `UploadedFilesService`, `storage/unattached-file.ts`, `FILE_UPLOAD_PATHS` của máy chủ frontend, việc dọn tệp chưa gắn sau 24 giờ | Cao | Test e2e của năm tài chính, nguồn tiền, yêu cầu xác nhận có tệp; `finny_fe/server/app.test.ts` |

Cuối phân hệ chạy lại toàn bộ bảng này một lần.

## 7. Điều kiện xong của phân hệ

Theo mục 8 của chiến lược, cộng thêm:

- Các chỗ "chờ FIN-21" trong code và trong `docs/features/fin-02/index.md` đã được nối hoặc có story nhận: điều kiện khóa kỳ (g) và (h), liên kết `INCIDENTS_PATH`, dòng "Lấy mốc mới sau sự cố", tự lưu trữ tệp khi khóa kỳ, các dòng báo cáo ngoại lệ của FIN-02 và FIN-03.
- Mục menu "Quản trị" có đủ năm mục của đặc tả và mỗi mục có route thật: Nhật ký, Kho tệp, Xác nhận của Tổng giám đốc, Báo cáo ngoại lệ, Sự cố sửa dữ liệu.
- Mỗi màn có ảnh ở 375, 768, 1440, tiếng Việt và tiếng Anh, trên Chrome.

## 8. Câu hỏi mở

Chủ dự án duyệt ngày 30/12/2026. Ba câu đã thành issue ở `anhdt-mindra/finny-tai-lieu-ba`:

- issue #130: Release 0 phải có phần "Lịch sử thay đổi" ở những loại bản ghi nào. Chặn phạm vi của US-05; US-04 làm trước với các loại đặc tả nêu tên.
- issue #131: tên tiếng Việt của loại đối tượng và của từng trường trong bảng so sánh lấy theo nguồn nào. Không chặn: trong lúc chờ, lấy đúng nhãn trên màn hình của phân hệ gốc.
- issue #133: tên hiển thị của các thao tác đã có trong code mà Danh sách thao tác không nêu (US-01, US-02). Không chặn.
- issue #134: màn Nhật ký, Kho tệp: câu E1 hiện tại chỗ hay sau khi về Trang chủ (US-02, US-09). Không chặn: trong lúc chờ về Trang chủ rồi hiện hộp.
- issue #135: dòng để trống cột Phân hệ thì ai xem được giá trị trước, sau (US-02, US-03). Không chặn.
- issue #136: nút "Mở bản ghi" với bản ghi không có trang chi tiết riêng và bản ghi của pháp nhân khác (US-02). Không chặn.
- issue #137: cột Bản ghi bị tác động của dòng cũ hiện tên lúc ghi hay tên hiện tại (US-02, US-03, US-04). Không chặn: trong lúc chờ giữ tên lúc ghi.
- issue #138: có cần ô lọc lấy hay không lấy dòng của pháp nhân ngừng hoạt động (US-02, US-03). Không chặn.
- issue #132: người có quyền "Sửa", "Xóa" trên FIN-21 ở một pháp nhân có lưu trữ, hủy được tệp dùng chung không. Chặn phần tệp dùng chung của US-09, US-10.

Đã chốt, không hỏi BA (chủ dự án, 30/12/2026, dòng đầu đổi ngày 31/12/2026):

- Màn Nhật ký và màn Kho tệp không sắp xếp theo từng cột: danh sách chỉ xếp theo thời gian, dòng mới nhất ở trên (chủ dự án, 31/12/2026, thay lời chốt ngày 30/12/2026 là có sắp xếp theo cột). Mỗi ô lọc vẫn phải có chỉ mục ở database; `/plan` của US-02 và US-09 liệt kê từng chỉ mục và có case tải lớn.
- Case liên story của mỗi story ghi trong chính file TC của story đó; không sửa file TC của story trước, case cũ cần chạy lại thì dẫn mã case (chủ dự án, 31/12/2026).
- Tệp chỉ bị đánh dấu "Không đọc được" (UC-06 E3) khi kho lưu trả lời tệp không còn, hoặc nội dung tải về sai mã kiểm tra tệp. Lỗi tạm thời (mất kết nối tới kho lưu, hết thời gian chờ) hiện MSG-CHUNG-35 kèm nút "Tải lại", không đánh dấu, không ghi nhật ký, không báo Kế toán trưởng. Áp cho US-07.
- Khôi phục sao lưu và điểm nối chuỗi nhật ký (`quy-tac.md`, mục Khóa chống sửa nhật ký, dòng "Khôi phục từ bản sao lưu" và "Khôi phục thử vào môi trường thử") làm cùng US-13.
