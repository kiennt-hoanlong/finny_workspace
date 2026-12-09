---
user_story:
  id: US-003-ocean-entry-inputs
  group: design-system
  title: "Ô nhập liệu nghiệp vụ kế toán: Number Input, Date Input, Lookup"
  goal: "Kế toán nhập số tiền, ngày và chọn mã (tài khoản, đối tượng, kho…) nhanh, đúng định dạng Việt Nam, kể cả chỉ dùng bàn phím."
  actor: "Người dùng nhập chứng từ (kế toán) và developer dựng form chứng từ"
  status: DRAFT
  acceptance_criteria:
    - "Number Input căn phải, hiển thị số theo định dạng Việt Nam (1.250.000; phần thập phân sau dấu phẩy) khi rời ô; khi đang nhập không làm nhảy con trỏ; trả giá trị dạng number (hoặc null khi trống) qua onValueChange"
    - "Number Input có prop số chữ số thập phân (mặc định 0) và prop cho phép số âm (mặc định không); ký tự không hợp lệ bị bỏ qua"
    - "Number Input hiển thị đúng 4 trạng thái Default, Focus, Error, Disabled của Figma"
    - "Date Input nhận gõ theo dd/mm/yyyy, tự chèn dấu /; ngày không tồn tại (vd 31/02/2026) chuyển sang trạng thái Error; trả giá trị ISO YYYY-MM-DD (hoặc null) qua onValueChange"
    - "Bấm icon lịch của Date Input mở bộ chọn ngày của trình duyệt; chọn xong ô hiển thị dd/mm/yyyy — thay bằng Calendar ở US-006-ocean-ready-for-dev (2026-12-07)"
    - "Date Input hiển thị đúng 3 trạng thái Default, Focus, Disabled của Figma"
    - "Lookup là combobox: gõ để lọc danh sách theo mã hoặc tên, không phân biệt hoa thường và dấu tiếng Việt (gõ 'tien mat' ra 'Tiền mặt')"
    - "Lookup Menu hiển thị 2 cột Mã | Tên như Figma; dòng đang chọn tô màu accent"
    - "Lookup dùng được hoàn toàn bằng bàn phím: mũi tên Xuống mở menu và di chuyển, Enter chọn, Esc đóng menu và giữ giá trị cũ, Tab rời ô; trình đọc màn hình nhận role combobox/listbox/option và aria-activedescendant"
    - "Chọn một dòng trong Lookup thì ô hiển thị mã đã chọn và gọi onValueChange với giá trị của dòng đó; khi không có kết quả, menu hiện câu thông báo truyền qua prop"
    - "Lookup hiển thị đúng 3 trạng thái Default, Focus, Disabled của Figma"
    - "Cả 3 ô đặt được vào Field (Layout Horizontal, label 120px) giống form chứng từ trong Figma"
    - "Playground của thư viện có mục cho Number Input, Date Input, Lookup với mọi state và một form chứng từ mẫu dùng Field Horizontal"
  steps:
    - "Kế toán tab vào ô số tiền, gõ 1250000, rời ô và thấy 1.250.000"
    - "Kế toán gõ 04122026 vào ô ngày và thấy 04/12/2026"
    - "Kế toán gõ '111' vào ô tài khoản, dùng mũi tên chọn '1111 Tiền Việt Nam', Enter"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    notes: "Làm được bằng Intl.NumberFormat('vi-VN'), input gốc và showPicker() của input date; combobox tự viết theo WAI-ARIA, không thêm dependency. Figma không vẽ lịch chọn ngày nên dùng bộ chọn của trình duyệt."
    evidence:
      - "Figma: Number Input 3:113 (State Default/Focus/Error/Disabled; mô tả 'căn phải, định dạng 1.250.000'), Date Input 3:139 (Default/Focus/Disabled; 'dd/mm/yyyy'), Lookup 3:126 (Default/Focus/Disabled; 'mở Lookup Menu'), Lookup Menu 3:140 ('cột Mã | Tên. Dòng đang chọn = accent')"
      - "Figma: Field 3:173 có Control instance swap sang Lookup/Date Input/Number Input; Layout Horizontal = nhãn 120px"
      - "Figma Component tokens input/* (collection 1:6)"
    gaps:
      - "Chưa có combobox primitive và hàm bỏ dấu tiếng Việt trong src/mindra-ui"
    last_verified: 2026-12-04
  notes: "Phụ thuộc US-001 (tokens, icons) và US-002 (Field, Input). Chưa có màn hình app dùng các ô này; nghiệm thu qua playground."
  open_questions_for_po:
    - question: "Số tiền có cho phép số âm và số lẻ thập phân không (vd số lượng 1,5 kg; điều chỉnh âm)?"
      why_it_matters: "Quyết định giá trị mặc định của Number Input và cách xử lý dấu '-' và ','."
      best_guess: "Mặc định số nguyên không âm; cả hai bật được bằng prop cho từng ô."
      answered: non-blocking
      answer: "2026-12-04: đồng ý theo best guess."
    - question: "Date Input có cần lịch chọn ngày theo thiết kế riêng không? Figma chỉ có icon lịch."
      why_it_matters: "Tự làm lịch là một component lớn; bộ chọn của trình duyệt khác nhau giữa Chrome/Safari."
      best_guess: "Dùng bộ chọn của trình duyệt; làm lịch riêng khi designer bổ sung thiết kế."
      answered: non-blocking
      answer: "2026-12-04: đồng ý theo best guess."
    - question: "Lookup lọc theo 'chứa' hay 'bắt đầu bằng' mã? Danh sách lấy sẵn hay tìm từ server khi gõ?"
      why_it_matters: "Hệ thống tài khoản nhiều dòng; tìm từ server cần trạng thái loading và debounce."
      best_guess: "Mã: bắt đầu bằng; tên: chứa. Component hỗ trợ cả danh sách tĩnh và hàm tìm async (có trạng thái loading)."
      answered: non-blocking
      answer: "2026-12-04: đồng ý theo best guess."
---

# US-003 Ô nhập liệu nghiệp vụ

**Status:** planned
**Lane:** normal

## Product Contract

Thư viện có Number Input, Date Input, Lookup (+ Lookup Menu) đúng Figma, nhập theo định dạng Việt Nam và dùng được
hoàn toàn bằng bàn phím. Xem library contract ở [design-system/index.md](../index.md).

## Design Notes

- UI surfaces: playground của thư viện (chưa có màn hình nghiệp vụ dùng).
- Domain rules: định dạng số vi-VN (`.` hàng nghìn, `,` thập phân), ngày dd/mm/yyyy, giá trị trả ra là number và ISO date.
- Text hiển thị (placeholder, câu không có kết quả) truyền qua props, không dùng i18n trong thư viện.

## Validation

| Layer       | Proof required | Status   |
| ----------- | -------------- | -------- |
| Unit        | Parse/format số, parse/validate ngày, bỏ dấu; tương tác bàn phím của Lookup | not run |
| Integration | Field Horizontal với 3 ô | not run |
| E2E         | Browser: form chứng từ mẫu trong playground, thao tác chỉ bằng bàn phím | not run |
| Platform    | Chrome + Safari (bộ chọn ngày) | not run |
| Release     | Build production thành công | not run |

## Harness Delta

Chưa có.

## Evidence

Bổ sung sau khi validate.

## Open questions for PO

1. **(non-blocking) Số tiền có cho phép số âm và số lẻ thập phân không?**
   Why it matters: Quyết định giá trị mặc định của Number Input và cách xử lý dấu '-' và ','.
   Best guess: Mặc định số nguyên không âm; cả hai bật được bằng prop cho từng ô.
   **Answer (2026-12-04):** đồng ý theo best guess.
2. **(non-blocking) Date Input có cần lịch chọn ngày theo thiết kế riêng không?**
   Why it matters: Tự làm lịch là một component lớn; bộ chọn của trình duyệt khác nhau giữa Chrome/Safari.
   Best guess: Dùng bộ chọn của trình duyệt; làm lịch riêng khi designer bổ sung thiết kế.
   **Answer (2026-12-04):** đồng ý theo best guess.
3. **(non-blocking) Lookup lọc theo 'chứa' hay 'bắt đầu bằng'? Danh sách lấy sẵn hay tìm từ server?**
   Why it matters: Hệ thống tài khoản nhiều dòng; tìm từ server cần loading và debounce.
   Best guess: Mã: bắt đầu bằng; tên: chứa. Hỗ trợ cả danh sách tĩnh và hàm tìm async.
   **Answer (2026-12-04):** đồng ý theo best guess.
