```yaml
user_story:
  id: US-16-thieu-quyen-thi-ve-trang-chu
  group: fin-01
  title: "Mở màn hình mình không có quyền thì được đưa về Trang chủ kèm câu báo"
  status: DRAFT
  sources:
    use_case: docs/product/release-0/fin-01/uc-4-03-chuyen-phap-nhan-lam-viec.md
    latest_spec: "repo anhdt-mindra/finny-tai-lieu-ba, docs/r0-fin-01.md: mục 6 dòng 11, UC 4.3 bước 2b, MSG-CHUNG-01 (mục 7.1), QT-34 h. CHƯA ĐỌC LẠI TRỰC TIẾP: session lập plan không được gắn repo này. Nội dung lấy từ phiếu giao việc, từ phần trích commit 5f69317 (25/12/2026) trong US-02 và từ bản chép v2.39. Phải đối chiếu lại nguyên văn trước khi duyệt."
    sequence: "docs/product/release-0/fin-01/sequences.md#2-một-thao-tác-sau-khi-đăng-nhập, #4-chuyển-pháp-nhân-làm-việc"
    rules: "FIN-01 QT-08, QT-10a f, QT-26, QT-30 a, QT-34 h; FIN-02 UC 4.1 4b; FIN-03 UC 4.1 4b, UC 4.2 1a, QT-24.2 f; FIN-13 mục 2.1, UC 4.7 1a"
    figma: "không có khung riêng; dùng lại hộp của TASK-1317"
  tasky: TASK-1383
  in_scope: "Người có pháp nhân đang làm việc nhưng thiếu ô quyền của màn hình, mở màn hình đó bằng địa chỉ, dấu trang, liên kết hay nút Back, Forward: về Trang chủ, hiện hộp báo, nhật ký có đúng một dòng Bị từ chối. Áp cho 53 địa chỉ cần ô quyền. Chỉ frontend."
  out_of_scope: "Đổi quyền của bất kỳ vai trò, ô quyền hay route nào của máy chủ. Người không có vai trò (TASK-1317) và người đã nghỉ việc (TASK-1313). Cách kiểm lại phiên và quyền khi đổi trang (TASK-1339). Nút, thao tác bị từ chối bên trong một trang đang mở được. Giữ dữ liệu của biểu mẫu chưa lưu khi quyền bị thu."
  depends_on: [US-02-dang-nhap-va-dang-xuat, US-03-kiem-quyen-va-chuyen-phap-nhan]
  acceptance_criteria:
    - "Người thiếu ô Xem của một màn hình mở thẳng địa chỉ màn hình đó thì về Trang chủ, hiện hộp MSG-CHUNG-01 có nút Đóng; màn hình kia không hiện và không đọc dữ liệu (mục 6 dòng 11)"
    - "Chuyển pháp nhân khi đang ở một màn hình thì về Trang chủ và không có hộp; sau đó bấm Back về màn hình mà pháp nhân mới không cho xem thì vẫn ở pháp nhân mới, về Trang chủ, có hộp (UC 4.3 bước 3 và 2b; TASK-1383)"
    - "Mỗi lần mở có đúng một dòng Bị từ chối ghi đúng địa chỉ và ô quyền; tải lại Trang chủ, đóng hộp, quay lại cửa sổ không ghi thêm (QT-34 h)"
    - "Back không quay lại địa chỉ vừa bị từ chối; tải lại trang thì hộp không hiện lại; không có vòng chuyển trang"
    - "Màn hình cần ô khác Xem (thêm, sửa, nhập, đảo) xử lý như trên khi thiếu ô đó"
    - "Phân hệ có câu riêng thì hộp dùng câu riêng: FIN-13 và người giữ vai trò Quản trị ở FIN-02, FIN-03, FIN-13"
    - "Trang không cần ô quyền, địa chỉ không có và Trang chủ giữ nguyên như hiện nay"
    - "Tổng giám đốc đang làm việc ở pháp nhân mà mình không có ô Xem FIN-01 vẫn mở được trang chi tiết của quản trị viên để Khóa khẩn (QT-10a f)"
    - "Máy chủ từ chối lần đọc của trang, dù phiên trên trình duyệt còn ghi có quyền, thì cũng về Trang chủ kèm hộp, không ghi dòng thứ hai (FIN-03 4b, vế thẻ trình duyệt khác)"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "Mỗi trang tự quyết: 38 tệp dùng PermissionGate, 9 trang dùng usePermission, 2 trang tổng quan tự tính, 1 trang chờ máy chủ trả lời"
      - "8 địa chỉ hiện không để lại dòng Bị từ chối nào (đo ngày 2026-12-25, bảng ở plan.md)"
      - "3 trang quản trị gọi máy chủ trước khi xét quyền: chỉ thêm lời báo vào thì thành hai dòng"
      - "Hộp MSG-CHUNG-01 đang nằm riêng trong RequireAuth, trang con chưa gọi được"
    last_verified: 2026-12-25
```

## Open questions for PO

1. **(blocking cho phần Kế toán của PR 2) Các phân hệ có câu riêng thì cũng về Trang chủ chứ?**
   Why it matters: FIN-13 mục 2.1 và UC 4.7 1a ghi "hiện câu ... không hiện số liệu", không nói ở lại hay về Trang chủ. FIN-02 4b và FIN-03 4.2 1a có câu riêng cho vai trò Quản trị.
   Best guess: về Trang chủ như mọi màn hình khác, hộp dùng câu riêng của phân hệ. Căn cứ: mục 6 dòng 11 (bản chép v2.39) cho phân hệ khác dùng câu riêng.

2. **(blocking) Trang thêm, sửa, nhập, đảo có theo cùng quy tắc không?**
   Why it matters: ví dụ Quản lý xem được danh bạ đối tác nhưng không được thêm, mở thẳng trang Thêm đối tác. Yêu cầu ban đầu chỉ nói thiếu quyền Xem. Có 8 địa chỉ loại này.
   Best guess: có, cùng một cách. Mục 6 dòng 11 (bản chép v2.39) nói "đường dẫn của việc mình không có quyền", không giới hạn ở Xem.

3. **(non-blocking) Đang nhập dở mà bị thu quyền thì dữ liệu mất có chấp nhận được không?**
   Why it matters: không còn quyền thì máy chủ cũng không cho lưu; giữ lại màn hình sẽ để lộ dữ liệu không còn được xem.
   Best guess: chấp nhận, như hiện nay.

4. **(non-blocking) Mục menu "Hệ thống" khi vai trò chỉ có ô Xem FIN-21.**
   Why it matters: mục này đang hiện cho họ, nhưng trang không có ô nào để mở, nên bấm vào sẽ bị đưa về kèm hộp. Ma trận nạp sẵn không có vai trò nào rơi vào đây; chỉ xảy ra khi ma trận bị sửa.
   Best guess: ẩn mục đó tới khi có màn hình FIN-21. Chỉ ẩn lối vào, không đổi quyền.

Last synced: 2026-12-25
