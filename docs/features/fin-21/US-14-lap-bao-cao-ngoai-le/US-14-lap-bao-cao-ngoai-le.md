```yaml
user_story:
  id: US-14-lap-bao-cao-ngoai-le
  group: fin-21
  title: "Lập và lưu báo cáo ngoại lệ hằng tháng cho từng pháp nhân, năm mục cố định"
  status: DRAFT
  sources:
    use_case: "finny-tai-lieu-ba/docs/r0-fin-21/10-bao-cao-ngoai-le.md@9fdb4da, FIN-21-UC-10 bước 1, 4 (cách ghi từng dòng), A1, A9, bảng Các mục cố định của báo cáo ngoại lệ; 00-tong-quan.md@9fdb4da, Yêu cầu chung dòng 1, 5"
    rules: "quy-tac.md@9fdb4da, mục Báo cáo ngoại lệ hằng tháng, dòng Lập báo cáo, Tháng bắt đầu có báo cáo, Tháng nhập bù không có báo cáo, Xếp sự kiện theo thời điểm thao tác, Các mục cố định, Nội dung không sửa được; mục Sự cố sửa dữ liệu, dòng Nhật ký và thông báo (QT-39.1 đến QT-39.4); issue #96 dòng 26"
    sequence: "10-bao-cao-ngoai-le.md@9fdb4da, biểu đồ luồng của BA"
    figma: "không có màn hình"
  tasky: TASK-1548
  in_scope: "Việc chạy 00:30 ngày 01 lập báo cáo của tháng vừa hết cho từng pháp nhân kể cả pháp nhân ngừng hoạt động, từ tháng 01/2027; chụp và lưu nội dung năm mục; mỗi pháp nhân mỗi tháng một báo cáo; chạy bù. Mỗi loại dòng của bảng Các mục cố định là một dòng của plan, ghi có hay chưa có nguồn. Dòng của FIN-02, FIN-03 đang ở 'Chờ FIN-21' (US-06, US-08, US-09 của FIN-02; FIN-03 US-04, US-07). Ghi chú 'Vai trò chưa có màn hình' theo issue #96 dòng 26."
  out_of_scope: "Màn xem, xác nhận đã xem, In, nhắc lại (US-15). Tin Lark dòng 3 (US-16, chờ FIN-04 TASK-1404); email hằng tháng đang có giữ chạy. Dòng của mục Danh mục thuộc FIN-04 (liên kết Lark, thông báo Gửi lỗi, kết nối dùng chung): bỏ theo quy ước 2 của README repo BA, US-16 nhận. Dòng mà phân hệ gốc chưa có chức năng (ví dụ bút toán đảo, đối soát) ghi ở bảng đối chiếu của /plan kèm task của phân hệ đó."
  depends_on: [US-11-xac-nhan-thay-doi-nhay-cam, US-12-su-co-sua-du-lieu, US-10-huy-tep, US-08-go-tep, US-07-xem-tai-tep-va-tep-khong-doc-duoc, FIN-01 US-09-ho-so-nhan-vien-va-nghi-viec, FIN-13 bút toán và đối soát]
  acceptance_criteria:
    - "00:30 ngày 01 theo giờ Việt Nam hệ thống lập báo cáo của tháng vừa hết cho từng pháp nhân, không chờ khóa kỳ, kể cả pháp nhân chưa có kỳ hoặc đang ngừng hoạt động; tháng trước 01/2027 không có báo cáo (bước 1, A1; QT-39.1 a, b, d)"
    - "Mỗi pháp nhân mỗi tháng đúng một báo cáo: chạy bù, chạy hai lần liền, hai tiến trình cùng lúc không tạo bản thứ hai; lập lỗi thì lần chạy sau lập lại (A9; Yêu cầu chung dòng 5)"
    - "Báo cáo có đủ năm mục Quyền, Sổ, Tiền, Đối tác, Danh mục; mục không có sự kiện ghi 'Không có'; mục Đối tác chỉ có ở báo cáo của Hoàn Long (bảng Các mục cố định; QT-39.3)"
    - "Mỗi dòng sự kiện có thời điểm, người làm, việc đã làm, bản ghi; cột 'việc đã làm' của mục Quyền ghi đúng chữ của bảng việc của FIN-01; dòng đếm (bấm Hiện, bị từ chối, khóa tạm) mỗi người một dòng kèm số lần; tên và bản ghi lấy từ dữ liệu thật (bước 4)"
    - "Sự kiện xếp theo thời điểm thao tác, không theo ngày hạch toán; yêu cầu xác nhận chỉ tính Đã xác nhận, xếp theo tháng xác nhận, cột thời gian ghi lúc gửi; sự cố có một dòng ở mỗi tháng nó còn chưa giải quyết hoặc được giải quyết (QT-39.2; dòng Nhật ký và thông báo)"
    - "Mục Tiền ghi số dư cuối kỳ của từng nguồn tiền chụp lúc lập; sổ sửa sau đó không làm báo cáo đổi; yêu cầu sửa nội dung báo cáo gửi thẳng bị từ chối (bảng dòng 3; bước 1; QT-39.4)"
    - "Dòng của bản ghi đã xóa trước lúc lập vẫn có, kèm chữ 'đã xóa ngày …, người xóa …'; tài khoản không có vai trò quá 90 ngày có dòng nhưng không có ghi chú 'Vai trò chưa có màn hình' (bảng dòng 4; issue #96 dòng 26)"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "`monthly-report-job.service.ts` chạy `30 0 1 * *` và gửi email các dòng; `monthly_report_runs` chỉ có `sentAt`: chưa lưu nội dung, chưa có trạng thái xác nhận."
      - "`findLines`, `composeReportLines`, `describeChange` dùng lại được cho mục Quyền; các mục Sổ, Tiền, Đối tác, Danh mục chưa có."
      - "Nguồn của từng dòng là nhật ký: story trước phải ghi đủ giá trị để báo cáo đọc; /plan lập bảng từng loại dòng với thao tác và loại đối tượng nguồn."
      - "Số dư cuối kỳ của nguồn tiền lấy từ FIN-13."
    last_verified: 2026-12-30
```

## Open questions for PO

None — ready for /plan
