```yaml
user_story:
  id: US-12-loi-vao-trang-chu-theo-vai-tro
  group: fin-01
  title: "Trang chủ: lối vào theo vai trò tại pháp nhân đang làm việc"
  status: DONE
  sources:
    use_case: docs/product/release-0/fin-01/uc-4-01-dang-nhap-va-dang-xuat.md
    latest_spec: "repo anhdt-mindra/finny-tai-lieu-ba, bản 56669d5 (24/12/2026): docs/r0-fin-01.md mục 4.1 bước 6 và ngoại lệ 6b, Bảng 4.11c; docs/r0-fin-13.md mục 4.7 bước 12; docs/r0-fin-02.md mục 2.3 dòng 16. Bản chép ở use_case còn là v2.39 (10/12/2026), bước 6 chỉ ghi 'mở trang chủ'; nội dung theo vai trò có từ bản 4497e79 (đẩy lên ngày 17/12/2026, issue BA #31). BA chốt thêm ở issue #113, #114, #115, #122, #123 ngày 25/12/2026, đặc tả sẽ cập nhật theo"
    sequence: "docs/product/release-0/fin-01/sequences.md#1-đăng-nhập (bước 'Mở trang chủ của pháp nhân đang làm việc'), #4-chuyển-pháp-nhân-làm-việc"
    rules: "FIN-01 QT-24, QT-26, QT-30 a; UC 4.1 bước 6, 6b; Bảng 4.11c; FIN-13 UC 4.7 bước 12; FIN-02 mục 2.3 dòng 16"
    figma: "736:362217 (khung duy nhất vẽ ô kiểu Trang chủ: lưới 3 cột, ô gồm tiêu đề, dòng số, dòng mô tả; mục menu đang chọn là Tổng hợp của nhóm Kế toán nên chưa chắc là Trang chủ). Không có khung Trang chủ cho Nhân sự, Xem báo cáo, Quản trị; khung gần nhất cho ô dẫn đường: 681:102314 (Hệ thống tổng quan)"
  tasky: TASK-1323, TASK-1324, TASK-1316, TASK-1325, TASK-1431
  in_scope: "Bước 6 của UC 4.1 cho các dòng Nhân sự, Xem báo cáo, Quản trị, Kế toán và Kế toán trưởng, người giữ nhiều vai trò; khung ô dùng chung của Trang chủ, nhận được ô có số từ phân hệ khác. Chỉ frontend. Làm thành bốn PR nối tiếp: TASK-1323, TASK-1324, TASK-1316, TASK-1325."
  out_of_scope: "Ô riêng của Tổng giám đốc, Giám đốc: Nhật ký truy cập, Báo cáo ngoại lệ, Xác nhận của Tổng giám đốc (chưa có story; Trang chủ của họ giữ như hiện nay). Ô 'Đề nghị chờ tôi duyệt (N)' (TASK-1319; story này chỉ dựng chỗ gắn). Câu 6b cho vai trò chỉ xem danh mục (TASK-1312, PR #162). Chặn người đã nghỉ việc và người không có pháp nhân (TASK-1313, TASK-1317). Ô Kết nối cho tới khi có màn hình FIN-04 (issue #113). Khung thông tin 'Bạn đang làm việc ở…' và tiêu đề kèm nhãn pháp nhân của khung 736:362217. Đổi thứ tự tab Quản trị và trang Hệ thống tổng quan (issue #115)."
  depends_on: [US-03-kiem-quyen-va-chuyen-phap-nhan, US-07-phap-nhan-va-phong-ban, US-09-ho-so-nhan-vien-va-nghi-viec]
  acceptance_criteria:
    - "Nhân sự thấy hai ô Phòng ban, Nhân viên trên Trang chủ, đúng thứ tự này; bấm ô nào thì mở màn hình đó (bước 6 dòng Nhân sự; TASK-1323)"
    - "Xem báo cáo thấy đúng hai ô Kế toán, Danh mục, không thấy ô của vai trò khác (bước 6 dòng Xem báo cáo, FIN-02 2.3 dòng 16; TASK-1324)"
    - "Quản trị thấy ô Người dùng, Pháp nhân; không có ô Danh mục, Nhân viên, Phòng ban; ô Kết nối chỉ thêm khi có màn hình (bước 6 dòng Quản trị, Bảng 4.11c; TASK-1316)"
    - "Kế toán, Kế toán trưởng thấy ba ô Bút toán nháp, Đối soát, Lương nhập bù (ô sau chỉ với người có quyền Tạo, Ghi sổ hoặc Sửa, hủy bút toán đã ghi sổ của FIN-13) với số của pháp nhân đang làm việc, bấm thì mở đúng nơi như trang Tổng hợp của nhóm Kế toán (bước 6 dòng Kế toán, FIN-13 4.7 bước 12, đặc tả v0.5.0; TASK-1325, TASK-1431)"
    - "Người giữ nhiều vai trò thấy ô của mọi vai trò tại pháp nhân đang làm việc, mỗi ô một lần, theo thứ tự menu; chuyển pháp nhân thì ô đổi theo vai trò ở pháp nhân mới (bước 6 dòng nhiều vai trò, QT-26; TASK-1325)"
    - "Một ô chỉ hiện khi vai trò còn ô Xem của màn hình đích và màn hình đó đã có; ô chỉ là lối tắt, quyền vẫn do màn hình đích và máy chủ kiểm (bước 6, QT-26, QT-30 a)"
    - "Vai trò không có dòng ô ở bước 6 (Thủ quỹ, Người lập phiếu, Quản lý) không thấy ô nào và vẫn thấy câu 6b, trừ khi được bật thêm ô Xem ngoài danh mục thì không hiện câu 6b (#122); chưa lấy được vai trò hoặc số liệu thì Trang chủ báo lỗi có nút thử lại, không hiện ô theo đoán (6b)"
    - "Trang chủ nhận thêm một ô có số từ phân hệ khác mà không sửa bảng ô theo vai trò; ô đó ẩn khi số bằng 0 (bước 6 dòng cuối)"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "Trang chủ mới có tiêu đề và câu 6b nửa đầu, chưa có ô nào (ảnh artifacts/truoc-trang-chu-*.png)"
      - "Phiên chỉ cho biết các ô quyền và isAdministrator (Quản trị ở pháp nhân bất kỳ), không cho biết vai trò tại pháp nhân đang làm việc; vai trò theo pháp nhân mới có ở GET /me/profile"
      - "Hai ô Bút toán nháp, Đối soát nằm kín trong trang Tổng hợp của nhóm Kế toán, trang khác chưa dùng được"
      - "Chưa có màn hình Kết nối (FIN-04)"
      - "Figma không có khung Trang chủ cho Nhân sự, Xem báo cáo, Quản trị; ô không có số, tiêu đề trang phải tự chọn"
      - "Bản chép đặc tả trong docs/product còn là v2.39, chưa có nội dung Trang chủ theo vai trò"
    last_verified: 2026-12-25
```

## Open questions for PO

1. **(đã chốt 25/12/2026, chủ dự án duyệt plan) Lấy vai trò tại pháp nhân đang làm việc từ đâu? Đọc từ GET /me/profile.**
   Why it matters: đặc tả chia ô theo vai trò, còn phiên chỉ có ô quyền; suy từ ô quyền thì sai ngay với ma trận nạp sẵn (xem plan.md, mục Quyết định kỹ thuật).
   Best guess: đọc từ GET /me/profile đã có, không đổi API. Cách thay thế là thêm danh sách vai trò vào phiên: gọn hơn nhưng đổi hợp đồng API và đụng tệp hai session khác đang sửa.

2. **(đã trả lời 25/12/2026) Issue #113 ở finny-tai-lieu-ba: ô Kết nối khi chưa có màn hình.** Không hiện; quy tắc này áp cho mọi ô của mọi vai trò.

3. **(đã trả lời 25/12/2026) Issue #114 ở finny-tai-lieu-ba: ô của Quản trị.** Chỉ Người dùng, Pháp nhân, Kết nối; các mục khác mở từ menu hoặc trang Hệ thống tổng quan.

4. **(đã trả lời 25/12/2026) Issue #115 ở finny-tai-lieu-ba: thứ tự hai ô của Nhân sự.** Phòng ban, rồi Nhân viên, theo menu đang có.

5. **(đã trả lời 25/12/2026, cùng issue #115) Thứ tự ô của người giữ nhiều vai trò.** Theo thứ tự menu. Dev áp dụng theo menu bên trái: Kế toán, Bút toán nháp, Đối soát, Danh mục, rồi Người dùng, Pháp nhân, Phòng ban, Nhân viên. TASK-1325 không yêu cầu thứ tự riêng.

6. **(đã trả lời 25/12/2026) Issue #122 ở finny-tai-lieu-ba: vai trò không có dòng ô được bật thêm ô Xem.** Không có ô và không hiện câu 6b; người dùng mở màn hình qua menu.

7. **(đã trả lời 25/12/2026) Issue #123 ở finny-tai-lieu-ba: chữ của ô không có số.** Người dùng, Pháp nhân, Phòng ban, Nhân viên dùng tên và mô tả của trang Hệ thống tổng quan; Kế toán, Danh mục chỉ có tên; không có khung thông tin pháp nhân, tiêu đề giữ như hiện nay.

8. **(chủ dự án chốt 25/12/2026, không tạo issue) Chữ của hai ô Bút toán nháp, Đối soát trên Trang chủ.** Dùng chữ đang có ở trang Tổng hợp của nhóm Kế toán, bố cục theo khung 736:362217, không đổi API. Khác khung ở dòng "Cũ nhất dd/mm/yyyy" và "Không có chênh lệch", nên khác câu trả lời của BA ở #123 ("ba ô có số vẫn làm theo khung"); báo BA và QC khi làm TASK-1325.

Last synced: 2026-12-25
