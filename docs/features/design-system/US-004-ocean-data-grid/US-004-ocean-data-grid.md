---
user_story:
  id: US-004-ocean-data-grid
  group: design-system
  title: "Lưới dữ liệu Ocean: ô tiêu đề, ô dữ liệu, sửa ô cơ bản, ô cây, thanh công cụ, phân trang, thẻ bản ghi"
  goal: "Kế toán xem, chọn và sửa nhanh từng ô (diễn giải, số tiền, tài khoản…) trong lưới đúng thiết kế, như lưới Hạch toán của phiếu chi; xem danh mục dạng cây; trên mobile xem cùng dữ liệu dạng thẻ."
  actor: "Người dùng xem và nhập chứng từ (kế toán) và developer dựng màn hình danh sách/form chứng từ"
  status: DRAFT
  acceptance_criteria:
    - "Grid Header Cell có 3 loại Text, Number (căn phải), Checkbox; cao 36px, nền table-header"
    - "Grid Cell có 8 loại Text, Number, Link, Status, Checkbox, Actions, Lookup, Total × 4 trạng thái Default, Hover, Selected, Focus đúng Figma; Number và Total căn phải và định dạng vi-VN; Status dùng Badge; Actions dùng Icon Button; cao 32px"
    - "Ghép các ô thành lưới: rê chuột vào dòng thì cả dòng sang Hover; tick checkbox đầu dòng thì dòng sang Selected; checkbox ở header chọn/bỏ chọn tất cả và hiện Indeterminate khi chọn một phần"
    - "Dòng tổng (Total) hiển thị cuối lưới; với cột Number được đánh dấu có tổng, lưới tự cộng giá trị các dòng; header cố định khi cuộn dọc"
    - "Cột được đánh dấu sửa được (loại Text, Number, Lookup): bấm vào ô, hoặc focus ô bằng Tab rồi bấm Enter/F2, thì ô sang trạng thái Focus và hiện ô nhập tương ứng (Input, Number Input, Lookup) với giá trị hiện tại"
    - "Khi đang sửa ô: Enter hoặc rời ô (blur) thì lưu và gọi onCellChange(rowId, columnKey, giá trị mới); Esc thì huỷ, ô trở lại giá trị cũ, không gọi callback; sau Enter/Esc focus ở lại ô vừa sửa"
    - "Sửa số tiền ở một dòng thì dòng tổng cập nhật ngay theo giá trị mới"
    - "Ô của cột không đánh dấu sửa được thì bấm vào không chuyển sang chế độ sửa"
    - "Tree Cell có Expanded, Collapsed, Leaf × Default, Selected; bấm mũi tên hoặc phím Trái/Phải để mở/thu nhánh; mỗi cấp thụt vào theo token spacing; Show lock hiện icon khoá kèm tooltip giải thích không được hạch toán"
    - "Grid Toolbar có ô tìm kiếm và các nút làm mới, lọc, cột, xuất, cài đặt, Thêm; mỗi nút gọi callback truyền qua props và có aria-label"
    - "Pagination hiển thị tổng số bản ghi, khoảng đang xem, chọn số dòng/trang; nút trang đầu, trước, sau, cuối bị disabled đúng lúc; gọi callback khi đổi trang hoặc số dòng"
    - "Record Card hiển thị Title, Amount (căn phải), Description, Meta, Status; ẩn được Description và Status qua props"
    - "Playground của thư viện có: lưới danh sách chứng từ (checkbox, status, actions, dòng tổng), lưới Hạch toán sửa được giống màn Phiếu chi PC00125 (Diễn giải, TK Nợ, TK Có, Số tiền, Đối tượng, Tổng cộng), lưới cây hệ thống tài khoản, danh sách Record Card"
  steps:
    - "Kế toán mở danh sách, rê chuột qua các dòng, tick chọn vài dòng, chọn tất cả"
    - "Trong lưới Hạch toán, kế toán bấm ô Số tiền dòng 2, gõ 900000, Enter; ô hiện 900.000 và Tổng cộng tăng tương ứng"
    - "Kế toán bấm ô TK Nợ, chọn tài khoản khác trong Lookup; bấm Esc ở một ô đang sửa để huỷ"
    - "Kế toán mở/thu nhánh tài khoản trong lưới cây bằng chuột và bàn phím"
    - "Kế toán đổi trang và số dòng/trang"
    - "Trên mobile, kế toán xem danh sách dạng Record Card"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    notes: "Hiển thị, chọn dòng, cây, phân trang và sửa từng ô làm được bằng table HTML + CSS Modules, dùng lại Input (US-002), Number Input và Lookup (US-003). Figma không có ghi chú hành vi cho việc sửa; hành vi sửa ô cơ bản trong story này do PO chốt ngày 2026-12-04. Điều hướng giữa các ô bằng phím, thêm/xoá dòng và validate để story sau."
    evidence:
      - "Figma: Grid Header Cell 3:23 (Type Text/Number/Checkbox), Grid Cell 3:104 (Type × State, 29 variants; 'Focus = ô đang sửa (dòng chứng từ)'), Tree Cell 35:256 (Type × State, Show lock), Grid Toolbar 3:179, Pagination 3:211 (Total, Range), Record Card 9:70 ('thay hàng lưới trên Mobile')"
      - "Figma màn Phiếu chi PC00125 — Desktop / Light (node 4:324, trang Patterns): lưới Hạch toán có cột TK Nợ/TK Có/Đối tượng dạng Lookup, ô Số tiền dòng 2 ở trạng thái Focus đang sửa, dòng Tổng cộng"
      - "Figma: quét cả 5 trang (Components, Preview, Patterns, Screens — Tiền mặt, Screens — Danh mục) không có annotation hay ghi chú hành vi về sửa ô, phím tắt, thêm/xoá dòng"
      - "Figma Component tokens grid/header-height 36, grid/row-height 32, grid/cell-padding-x 8, grid/cell-gap 6, grid/font-size, grid/icon-size (collection 1:6)"
      - "Figma Color: table-header, selection (collection 1:3)"
    gaps:
      - "Chưa có spec hành vi cho điều hướng ô, thêm/xoá dòng, validate — ngoài phạm vi, tách story sau"
    last_verified: 2026-12-04
  notes: "Phụ thuộc US-001, US-002 (Checkbox, Badge, Icon Button, Tooltip, Input) và US-003 (Number Input, Lookup). Ngoài phạm vi: Tab/mũi tên chuyển giữa các ô, Tab ở ô cuối tạo dòng mới, xoá dòng, validate dữ liệu ô, sắp xếp/kéo độ rộng/ẩn hiện cột, virtualization."
  open_questions_for_po:
    - question: "Lưới cần sửa dữ liệu trực tiếp trong ô hay chỉ hiển thị + chọn dòng?"
      why_it_matters: "Sửa trong ô với điều hướng bàn phím là một engine riêng, gấp nhiều lần phạm vi hiện tại; quyết định TC và ước lượng."
      best_guess: "Sửa ô cơ bản: bấm hoặc Enter/F2 để sửa, Enter/blur lưu, Esc huỷ; điều hướng ô và thêm/xoá dòng tách story sau."
      answered: blocking
      answer: "2026-12-04: Figma không có ghi chú hành vi; PO chọn sửa ô cơ bản như best guess. Điều hướng ô bằng phím, thêm/xoá dòng tách story sau khi có spec hành vi."
    - question: "Trên mobile, lưới có tự chuyển sang Record Card không, hay màn hình tự chọn hiển thị cái nào?"
      why_it_matters: "Tự chuyển cần quy ước map cột sang Title/Amount/Description/Meta."
      best_guess: "Không tự chuyển; màn hình tự render Record Card khi ở Mobile."
      answered: non-blocking
      answer: "2026-12-04: đồng ý theo best guess."
    - question: "Lưới có cần sắp xếp theo cột, kéo đổi độ rộng cột, ẩn/hiện cột (nút 'cột' trên toolbar) không?"
      why_it_matters: "Mỗi tính năng thêm state và tương tác riêng."
      best_guess: "Chưa làm; nút trên toolbar chỉ gọi callback để màn hình tự xử lý."
      answered: non-blocking
      answer: "2026-12-04: đồng ý theo best guess."
---

# US-004 Lưới dữ liệu Ocean

**Status:** planned
**Lane:** normal

## Product Contract

Thư viện có đủ các mảnh của lưới dữ liệu theo Figma và ghép được thành lưới danh sách, lưới sửa ô cơ bản (như lưới
Hạch toán của phiếu chi), lưới cây, kèm toolbar, phân trang và thẻ bản ghi cho mobile. Xem library contract ở
[design-system/index.md](../index.md).

## Hành vi sửa ô (PO chốt 2026-12-04, Figma không mô tả)

| Thao tác | Kết quả |
| --- | --- |
| Bấm ô sửa được / focus ô + Enter hoặc F2 | Ô sang Focus, hiện ô nhập theo loại cột với giá trị hiện tại |
| Enter hoặc blur khi đang sửa | Lưu, gọi `onCellChange(rowId, columnKey, value)`, focus ở lại ô |
| Esc khi đang sửa | Huỷ, trả giá trị cũ, không gọi callback, focus ở lại ô |
| Bấm ô không sửa được | Không vào chế độ sửa |
| Ngoài phạm vi | Tab/mũi tên chuyển ô, thêm/xoá dòng, validate |

## Design Notes

- UI surfaces: playground của thư viện.
- Domain rules: số và tổng căn phải, định dạng vi-VN; Tree Cell lock nghĩa là không hạch toán được tại pháp nhân hiện tại.
- Dùng table HTML gốc để có sẵn ngữ nghĩa cho trình đọc màn hình. Lưới không giữ dữ liệu: dữ liệu vào qua props, thay đổi ra qua callback.

## Validation

| Layer       | Proof required | Status   |
| ----------- | -------------- | -------- |
| Unit        | Render từng loại ô/state; chọn tất cả/indeterminate; vào/lưu/huỷ sửa ô (Enter, blur, Esc, F2); tổng tự cộng; mở/thu cây bằng phím; trạng thái nút phân trang | not run |
| Integration | Lưới Hạch toán mẫu ghép Number Input + Lookup + dòng tổng | not run |
| E2E         | Browser: lưới danh sách, lưới Hạch toán (sửa số tiền, đổi tài khoản, huỷ), lưới cây trong playground | not run |
| Platform    | Mobile 375px: Record Card | not run |
| Release     | Build production thành công | not run |

## Harness Delta

Chưa có.

## Evidence

Bổ sung sau khi validate.

## Open questions for PO

1. **(blocking) Lưới cần sửa dữ liệu trực tiếp trong ô hay chỉ hiển thị + chọn dòng?**
   Why it matters: Sửa trong ô với điều hướng bàn phím là một engine riêng, gấp nhiều lần phạm vi hiện tại.
   Best guess: Sửa ô cơ bản; điều hướng ô và thêm/xoá dòng tách story sau.
   **Answer (2026-12-04):** Figma không có ghi chú hành vi; PO chọn sửa ô cơ bản (xem bảng "Hành vi sửa ô"). Điều hướng ô bằng phím, thêm/xoá dòng tách story sau khi có spec.
2. **(non-blocking) Trên mobile, lưới có tự chuyển sang Record Card không?**
   Why it matters: Tự chuyển cần quy ước map cột sang Title/Amount/Description/Meta.
   Best guess: Không tự chuyển; màn hình tự render Record Card khi ở Mobile.
   **Answer (2026-12-04):** đồng ý theo best guess.
3. **(non-blocking) Lưới có cần sắp xếp, kéo độ rộng, ẩn/hiện cột không?**
   Why it matters: Mỗi tính năng thêm state và tương tác riêng.
   Best guess: Chưa làm; nút toolbar chỉ gọi callback.
   **Answer (2026-12-04):** đồng ý theo best guess.
