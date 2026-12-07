---
user_story:
  id: US-006-ocean-ready-for-dev
  group: design-system
  title: "Bổ sung theo bản Ready for dev: trạng thái tương tác, menu, popover, lịch chọn ngày"
  goal: "Kế toán thấy phản hồi rõ khi rê chuột và bấm, chọn được hành động từ menu (tạo chứng từ, hành động dòng, số dòng mỗi trang, đơn vị, tài khoản, thông báo) và chọn ngày trên lịch giống nhau ở mọi trình duyệt, bằng chuột hoặc chỉ bàn phím, đúng thiết kế đã chốt."
  actor: "Người dùng phần mềm kế toán và developer dựng màn hình bằng mindra-ui"
  status: DRAFT
  acceptance_criteria:
    # A. Token và trạng thái tương tác
    - "A1. Biến --mindra-warning-strong có trong thư viện: Light = amber/700, Dark = amber/400; snapshot Figma và CSS sinh ra khớp nhau (test kiểm tra file sinh ra vẫn pass)"
    - "A2. Button có trạng thái Pressed khi đang nhấn: Default và Destructive mờ 80%; Outline và Ghost nền accent. Secondary: hover mờ 80%, nhấn mờ 70%. Button Link không gạch chân khi rê chuột"
    - "A3. Icon Button có trạng thái Hover và Pressed như Figma, và nhận prop tooltip: rê chuột hoặc focus bằng bàn phím thì hiện tooltip với chữ đó, trình đọc màn hình đọc chữ đó làm tên nút"
    - "A4. Tabs Trigger và Tab Line: rê chuột vào tab chưa chọn thì chữ đổi sang màu foreground; tab đang chọn giữ nguyên"
    # B. Menu dùng chung
    - "B1. Menu mở neo theo nút bấm, có prop hướng (dưới hoặc trên) và căn (mép đầu hoặc mép cuối); không đủ chỗ ở hướng đã chọn thì tự lật sang hướng kia; menu không bị khung cuộn hoặc ô lưới cắt mất"
    - "B2. Mục menu có nhãn, icon tuỳ chọn, dấu check khi được chọn, kiểu thường hoặc destructive; có đường ngăn và nhãn nhóm. Mục đang trỏ (chuột hoặc bàn phím) tô nền accent; mục destructive khi trỏ có nền destructive mờ khoảng 10% và chữ destructive. Kích thước, padding, bo góc (radius/md) khớp Figma"
    - "B3. Menu dùng được hoàn toàn bằng bàn phím: Enter, Space hoặc mũi tên Xuống mở menu và trỏ mục đầu; mũi tên Lên mở và trỏ mục cuối; mũi tên lên/xuống di chuyển (bỏ qua mục bị khoá), Home/End về đầu/cuối, gõ chữ cái nhảy tới mục bắt đầu bằng chữ đó; Enter chọn và đóng; Esc đóng và trả focus về nút; Tab đóng menu"
    - "B4. Trình đọc màn hình nhận role menu, menuitem, menuitemcheckbox hoặc menuitemradio (danh sách chọn một: số dòng, đơn vị), separator; nút mở có aria-haspopup và aria-expanded đúng trạng thái"
    - "B5. Chọn một mục gọi callback của mục đó rồi đóng menu; bấm ra ngoài menu thì đóng và không chọn gì"
    # C. Các nơi dùng menu và popover
    - "C1. Split Button: bấm phần mũi tên mở menu do developer truyền vào (vd Menu / Tạo chứng từ); prop hướng Down/Up như Figma; khi menu mở, phần mũi tên ở trạng thái Open; bấm phần nhãn vẫn chạy hành động chính"
    - "C2. Ô Actions của lưới: nút có nhãn truyền qua prop (vd 'Xem') kèm mũi tên mở menu hành động dòng; khi menu mở ô có nền accent (State=Open); chọn mục gọi callback kèm dòng tương ứng"
    - "C3. Pagination dùng Page Size Select thay cho select gốc: dáng như ô nhập 72×32, bấm mở menu số dòng phía trên, số đang chọn có dấu check, khi mở có viền ring; chọn số khác thì đổi số dòng mỗi trang"
    - "C4. Lookup có prop căn menu: Start (mép trái ô) và End (mép phải ô), dùng chung cơ chế định vị với Menu"
    - "C5. App Header: bấm tên đơn vị (Entity Switcher) mở menu đơn vị có nhãn nhóm và dấu check ở đơn vị đang chọn; chọn đơn vị gọi callback"
    - "C6. App Header: bấm avatar (Account Trigger) mở menu tài khoản gồm khối hồ sơ (tên, chức danh) và các mục do developer truyền vào; khi mở avatar có viền ring"
    - "C7. App Header: nút chuông (Notification Trigger) có chấm đỏ khi còn thông báo chưa đọc; bấm mở Popover Thông báo gồm tiêu đề, link 'Đánh dấu đã đọc', danh sách (chấm xanh cho thông báo chưa đọc) và link 'Xem tất cả thông báo'; khi mở nút có nền accent; danh sách rỗng hiện câu truyền qua prop; Esc thì đóng và trả focus về nút, bấm ra ngoài thì đóng (focus ở chỗ vừa bấm)"
    # D. Lịch chọn ngày
    - "D1. Calendar hiển thị như Figma: tiêu đề tháng ('Tháng 12, 2026'), nút tháng trước và tháng sau, hàng thứ T2…CN, lưới ngày ô 32px; tuần bắt đầu từ Thứ 2; tháng cần 6 hàng thì hiện đủ 6 hàng"
    - "D2. Ngày đang chọn tô primary, hôm nay tô accent, ngày thuộc tháng trước/sau hiện chữ muted và bấm vào thì chọn ngày đó; bấm nút tháng trước/sau đổi tháng đang xem; bấm một ngày gọi onValueChange với ngày ISO YYYY-MM-DD"
    - "D3. Calendar dùng được bằng bàn phím: mũi tên trái/phải đổi 1 ngày, lên/xuống đổi 1 tuần (tự sang tháng khác khi vượt), Home/End về đầu/cuối tuần, PageUp/PageDown đổi tháng, Shift+PageUp/PageDown đổi năm, Enter hoặc Space chọn ngày đang trỏ; trình đọc màn hình nhận lưới ngày dạng grid, mỗi ô đọc đủ ngày tháng năm, ngày đang chọn có aria-selected, hôm nay có aria-current='date'"
    - "D4. Calendar dùng được riêng (không cần Date Input), có prop giá trị, tháng mặc định, ngày nhỏ nhất và lớn nhất (ngày ngoài khoảng bị khoá)"
    - "D5. Date Input mở Calendar thay cho bộ chọn của trình duyệt: bấm icon lịch hoặc Alt+mũi tên Xuống thì mở, ô ở State=Open như Figma, focus vào ngày đang chọn (chưa có ngày thì vào hôm nay); ô đang có ngày hợp lệ thì lịch mở ở tháng của ngày đó, ô đang lỗi thì mở ở tháng hiện tại"
    - "D6. Chọn ngày trong Calendar thì Date Input hiển thị dd/mm/yyyy, gọi onValueChange với ngày ISO, đóng lịch và trả focus về ô; Esc hoặc bấm ra ngoài thì đóng mà không đổi giá trị; gõ ngày dd/mm/yyyy như cũ vẫn chạy"
    # E. Playground
    - "E1. Playground có mục cho mọi trạng thái và component ở trên, kèm form chứng từ mẫu (Date Input mở lịch) và lưới mẫu dùng menu thật"
  steps:
    - "Kế toán rê chuột rồi nhấn nút Lưu và thấy nút đổi màu ở cả hai trạng thái"
    - "Kế toán bấm mũi tên của nút 'Chi tiền', dùng mũi tên Xuống chọn 'Sao chép chứng từ', Enter"
    - "Kế toán bấm 'Xem' ở một dòng trong lưới và chọn 'Xoá' trong menu hành động dòng"
    - "Kế toán đổi số dòng mỗi trang từ 20 sang 50 ở thanh phân trang"
    - "Kế toán đổi đơn vị kế toán, mở menu tài khoản, mở danh sách thông báo từ App Header"
    - "Kế toán tab vào ô Ngày chứng từ, nhấn Alt+mũi tên Xuống, dùng mũi tên và PageDown chọn ngày ở tháng sau, Enter"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    notes: "Mọi phần dựng được bằng HTML, Date/Intl và React có sẵn, không thêm dependency. Đã có sẵn cách định vị theo toạ độ màn hình (Tooltip), combobox (Lookup) và parseVnDate để mở rộng. App chưa dùng SplitButton, Pagination, Lookup, IconButton, DateInput, AppHeader nên thay đổi không ảnh hưởng màn hình nghiệp vụ; nghiệm thu qua playground."
    evidence:
      - "Figma 'Ready for dev' 119:765 — Button 2:121 (State Hover/Pressed 110:337…110:476), Icon Button 2:140 (Hover/Pressed 110:487…110:585, prop Tooltip:text), Tabs Trigger Hover 109:5420, Tab Line Hover 109:5423"
      - "Figma: Menu Item 112:373 (Default/Destructive × Default/Hover), Menu / Tạo chứng từ 112:376, Menu / Hành động dòng 112:401, Menu / Số dòng 112:447, Menu / Đơn vị 112:472, Menu / Tài khoản 112:505, Popover / Thông báo 112:541"
      - "Figma: Split Button 16:428 (State Default/Hover/Open × Menu Down/Up), Grid Cell Type=Actions State=Open 113:512, Lookup 3:126 (Align Start/End 117:6734…117:6746), Page Size Select 113:572, Entity Switcher 114:538, Account Trigger 114:575, Notification Trigger 114:615"
      - "Figma: Calendar 95:214 (250×262, padding 12, gap 8, nền popover, viền border, shadow md; ô ngày 32px, gap 2; hàng thứ T2…CN), Date Input State=Open 95:2253"
      - "Figma variables: semantic warning-strong (amber/700 Light, amber/400 Dark) chưa có trong finny_fe/src/mindra-ui/figma/variables.json"
      - "finny_fe/src/mindra-ui/components/split-button/split-button.tsx — chỉ có onMenuClick + aria-haspopup='menu', chưa có menu"
      - "finny_fe/src/mindra-ui/components/pagination/pagination.tsx — dùng Select gốc cho số dòng mỗi trang"
      - "finny_fe/src/mindra-ui/components/button/button.module.css — chưa có :active; .secondary:hover pha màu foreground; .link:hover gạch chân"
      - "finny_fe/src/mindra-ui/components/data-grid/data-grid.tsx — kiểu cột 'actions' đã có, chưa có menu"
      - "finny_fe/src/mindra-ui/blocks/app-header/app-header.tsx — AppHeaderEntity, AppHeaderAvatar chỉ có onClick; chưa có Notification Trigger"
      - "finny_fe/src/mindra-ui/components/date-input/date-input.tsx:81 — icon lịch gọi showPicker() của input date ẩn"
      - "finny_fe/src/mindra-ui/components/tooltip — định vị position: fixed theo toạ độ của nút, tái dùng được cho popup"
      - "finny_fe/src/mindra-ui/utils/date-format.ts — parseVnDate, định dạng dd/mm/yyyy"
    gaps:
      - "Chưa có cơ chế popup dùng chung (neo, lật hướng, bấm ra ngoài, trả focus) và chưa có Menu, MenuItem, Popover"
      - "Chưa có Page Size Select, Notification Trigger, Popover Thông báo, Calendar"
      - "Thiếu token warning-strong trong snapshot"
    last_verified: 2026-12-07
  notes: "Gộp toàn bộ thay đổi của bản Ready for dev vào một story thay vì mở change request trên từng US-002…US-005. Phần menu của Split Button chuyển từ US-002 sang đây; Calendar thay tiêu chí 'mở bộ chọn ngày của trình duyệt' của US-003. Select dùng chung vẫn là select gốc vì Figma chưa có thiết kế riêng. Thứ tự làm đề xuất: A → B → C → D (D dùng popup của B)."
  open_questions_for_po:
    - question: "Mục destructive trong menu khi rê chuột: Figma tô nền destructive đậm 100% trong khi chữ cũng màu destructive, làm chữ biến mất. Làm theo cách nào?"
      why_it_matters: "Quyết định màu của mục Xoá trong menu hành động dòng."
      best_guess: "Nền destructive mờ khoảng 10%, chữ giữ màu destructive."
      answered: non-blocking
      answer: "2026-12-07: đồng ý theo best guess."
    - question: "Menu Item bo góc 3px viết cứng, không gắn token. Dùng token nào?"
      why_it_matters: "Thư viện không cho dùng số cố định; token gần nhất là radius/sm 2px và radius/md 4px."
      best_guess: "Dùng radius/md."
      answered: non-blocking
      answer: "2026-12-07: đồng ý theo best guess."
    - question: "Select dùng chung có cần đổi sang danh sách tuỳ biến giống menu không?"
      why_it_matters: "Figma chỉ thiết kế Page Size Select; đổi Select chung là thêm phạm vi."
      best_guess: "Giữ select gốc; làm lại khi designer có thiết kế."
      answered: non-blocking
      answer: "2026-12-07: đồng ý theo best guess."
    - question: "Tên thứ và tiêu đề tháng của Calendar có cần đổi ngôn ngữ không?"
      why_it_matters: "Thư viện không có i18n; chữ mặc định sẽ là tiếng Việt."
      best_guess: "Mặc định tiếng Việt (T2…CN, 'Tháng 12, 2026'), đổi được qua props."
      answered: non-blocking
      answer: "2026-12-07: làm theo best guess (user duyệt spec và plan không đổi điểm này)."
    - question: "Lịch có cần chọn nhanh tháng/năm (bấm tiêu đề để ra danh sách tháng, năm) không? Figma chỉ có nút tháng trước/sau."
      why_it_matters: "Nhập chứng từ năm cũ phải bấm nhiều lần; chế độ chọn năm là thêm phạm vi chưa có thiết kế."
      best_guess: "Chưa làm; dùng Shift+PageUp/PageDown để đổi năm, và vẫn gõ ngày trực tiếp được."
      answered: non-blocking
      answer: "2026-12-07: làm theo best guess (user duyệt spec và plan không đổi điểm này)."
---

# US-006 Bổ sung theo bản Ready for dev

**Status:** in_progress (đủ 4 mốc A–E, chờ /release)
**Lane:** normal

## Product Contract

Thư viện khớp bản "Ready for dev" (Figma 119:765): trạng thái tương tác mới, Menu và Popover dùng chung gắn vào
Split Button, ô Actions của lưới, Pagination, Lookup và App Header, và Calendar thay bộ chọn ngày của trình duyệt
trong Date Input. Xem library contract ở [design-system/index.md](../index.md).

## Design Notes

- UI surfaces: playground của thư viện. App chưa dùng các component bị đổi.
- Mọi chữ (nhãn mục, tiêu đề, câu khi rỗng) truyền qua props, thư viện không chứa chữ nghiệp vụ. Calendar có chữ mặc định tiếng Việt, đổi được qua props.
- Menu theo pattern Menu Button của WAI-ARIA. Popover Thông báo là dialog không modal (chứa link, không phải menu). Calendar theo pattern Date Picker Dialog của WAI-ARIA.
- Ngày là ISO YYYY-MM-DD, không có giờ và không đổi theo múi giờ.
- Không thêm dependency; định vị popup mở rộng từ cách Tooltip đang làm.

## Validation

| Layer       | Proof required | Status   |
| ----------- | -------------- | -------- |
| Unit        | Token sinh ra; định vị (hướng, căn, lật); bàn phím và role của Menu; từng nơi dùng menu; lưới tháng của Calendar (tuần bắt đầu T2, 5–6 hàng, năm nhuận, min/max) | not run |
| Integration | Pagination với Page Size Select; lưới có ô Actions; App Header đủ 3 trigger; Date Input mở, chọn, đóng, trả focus | not run |
| E2E         | Browser: playground, thao tác chuột và chỉ bàn phím; menu trong vùng cuộn không bị cắt; chọn ngày trong form mẫu | not run |
| Platform    | Chrome + Safari | not run |
| Release     | Build production thành công | not run |

## Harness Delta

Intake id `2` (change_request, normal).

## Evidence

Bổ sung sau khi validate.

## Open questions for PO

1. **(non-blocking) Mục destructive khi rê chuột: Figma tô nền destructive 100%, chữ cũng destructive nên chữ biến mất. Làm thế nào?**
   Why it matters: Quyết định màu của mục Xoá trong menu hành động dòng.
   Best guess: Nền destructive mờ khoảng 10%, chữ giữ màu destructive.
   **Answer (2026-12-07):** đồng ý theo best guess.
2. **(non-blocking) Menu Item bo góc 3px viết cứng. Dùng token nào?**
   Why it matters: Thư viện không cho dùng số cố định; gần nhất là radius/sm 2px và radius/md 4px.
   Best guess: Dùng radius/md.
   **Answer (2026-12-07):** đồng ý theo best guess.
3. **(non-blocking) Select dùng chung có đổi sang danh sách tuỳ biến không?**
   Why it matters: Figma chỉ thiết kế Page Size Select; đổi Select chung là thêm phạm vi.
   Best guess: Giữ select gốc; làm lại khi designer có thiết kế.
   **Answer (2026-12-07):** đồng ý theo best guess.
4. **(non-blocking) Tên thứ và tiêu đề tháng của Calendar có cần đổi ngôn ngữ không?**
   Why it matters: Thư viện không có i18n; chữ mặc định sẽ là tiếng Việt.
   Best guess: Mặc định tiếng Việt (T2…CN, 'Tháng 12, 2026'), đổi được qua props.
   **Answer (2026-12-07):** làm theo best guess (user duyệt spec và plan không đổi điểm này).
5. **(non-blocking) Có cần chọn nhanh tháng/năm bằng cách bấm tiêu đề không? Figma chỉ có nút tháng trước/sau.**
   Why it matters: Nhập chứng từ năm cũ phải bấm nhiều lần; chế độ chọn năm là thêm phạm vi chưa có thiết kế.
   Best guess: Chưa làm; dùng Shift+PageUp/PageDown để đổi năm, và vẫn gõ ngày trực tiếp được.
   **Answer (2026-12-07):** làm theo best guess (user duyệt spec và plan không đổi điểm này).
