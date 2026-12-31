```yaml
user_story:
  id: US-03-xuat-nhat-ky
  group: fin-21
  title: "Xuất các dòng nhật ký đang lọc ra tệp Excel"
  status: DRAFT
  sources:
    use_case: "finny-tai-lieu-ba/docs/r0-fin-21/04-xuat-nhat-ky.md@9fdb4da, FIN-21-UC-04; 00-tong-quan.md@9fdb4da, Yêu cầu chung dòng 10"
    rules: "quy-tac.md@9fdb4da, mục Quyền xem và xuất nhật ký, dòng Tệp xuất, Số bị che, Dòng lương của bút toán; mục Việc nào được ghi nhật ký, dòng Xuất dữ liệu ra tệp (QT-13, QT-41, QT-11)"
    sequence: "04-xuat-nhat-ky.md@9fdb4da, biểu đồ luồng của BA"
    figma: "file 7PUbmoUj7hNky7AcbRKt8d, page FIN-21 (1665:68141; page ghi đã chuyển sang file Finny R0 ngày 23/12, chưa có mã file mới): 1665:70492, 1667:216983, 1667:211533, 1665:70562, 1665:70637"
  tasky: TASK-1537
  in_scope: "UC-04 bước 1 đến 5, A1, A2, E1, E2, E3."
  out_of_scope: "Xuất danh sách ở màn Kho tệp (US-09)."
  depends_on: [US-02-man-nhat-ky-truy-cap]
  acceptance_criteria:
    - "Nút 'Xuất Excel' chỉ hiện với người có quyền Xem và Xuất dữ liệu trên FIN-21; gửi thẳng khi thiếu quyền bị từ chối và ghi dòng Bị từ chối (A1; QT-10 a, b)"
    - "Bấm nút thì hộp hỏi nêu số dòng sẽ xuất, có nút 'Không' và 'Xuất'; 'Không' đóng hộp, không tạo tệp; nút 'Xuất' mờ và ghi 'Đang xử lý…' cho tới khi có kết quả (bước 2, 3; Yêu cầu chung dòng 10)"
    - "Tệp gồm mọi dòng khớp bộ lọc mà người xuất được thấy, không chỉ trang đang xem; cột như màn hình, có cột số thứ tự, không có mã kiểm tra dòng; đầu tệp ghi điều kiện lọc, người xuất, thời điểm, số dòng, số thứ tự nhỏ nhất và lớn nhất (bước 4, 5; QT-13)"
    - "Giá trị trước, sau ghi mỗi trường một dòng trong ô; ô quá 32.767 ký tự thì cắt ở dòng cuối còn vừa và ghi '… còn {N} dòng, xem trên Finny'; số cá nhân và dòng lương che như màn hình; dòng của phân hệ người xuất không có quyền Xem để trống hai cột giá trị (bước 4, A2; QT-11)"
    - "Xuất xong trình duyệt tải tệp, hiện 'Đã xuất {N} dòng nhật ký ra tệp Excel' và nhật ký có đúng một dòng Xuất ghi điều kiện lọc và số dòng (bước 5; QT-41)"
    - "Không có dòng khớp, hơn 1.000.000 dòng khớp, hoặc lỗi tạo tệp: hiện đúng câu E1, E3, E2, không có tệp, không ghi dòng Xuất; đúng 1.000.000 dòng thì xuất được (E1, E2, E3)"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "Chưa có route xuất nhật ký; mẫu dựng tệp ở máy chủ rồi mới ghi nhật ký có ở `journal/ledger-export.service.ts`."
      - "Máy chủ frontend giới hạn 15 giây cho một lời gọi tới backend; tệp tới 1.000.000 dòng cần cách tải không bị giới hạn này cắt: /plan chọn cách và ghi vào Quyết định kỹ thuật."
      - "Chưa có hàm đếm dòng khớp dùng chung cho hộp hỏi và cho ngưỡng 1.000.000."
    last_verified: 2026-12-30
```

## Open questions for PO

None — ready for /plan
