Last run: 2026-12-08
Last synced: 2026-12-08 (release: H06, H09 tên menu; H11, E01, E02 cách dựng điều kiện trên playground; H12–H14 chạy lại sau khi thêm "Log App Header" vào demo; thêm H21–H24, E12–E14, R04 cho mục F)

<!-- Mode: Mixed — Browser (playground của thư viện) và Integration (lệnh npm: test, lint, type-check, build) -->

Giá trị tham chiếu lấy từ Figma "[DS] Kế toán — Ocean" (fileKey `7PUbmoUj7hNky7AcbRKt8d`), section "Ready for dev" (`119:765`).
Chạy playground bằng `npm run ui:dev` (http://localhost:3100) trong `finny_fe/`. "Log" là dòng ghi callback mà playground
hiện dưới mỗi demo (App Header: dòng "Log App Header" ngay dưới khung app mẫu).

## HAPPY

### TC-006-ocean-ready-for-dev-H01
- type: happy_path
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Chạy `npm run ui:tokens`, sau đó `git status src/mindra-ui/styles`.
2. Chạy `npm run test:ci -- src/mindra-ui/scripts`.
3. Mở playground, mục Color, đọc giá trị computed của `--mindra-warning-strong` ở theme Light rồi Dark.

**Expected result:** Không có file CSS nào đổi sau bước 1. Test pass với Color = 42 biến. `--mindra-warning-strong` bằng giá trị của `--mindra-color-amber-700` ở Light và `--mindra-color-amber-400` ở Dark; mục Color có ô `warning-strong`.

---

### TC-006-ocean-ready-for-dev-H02
- type: happy_path
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Mục Button của playground: với từng variant Default, Secondary, Outline, Ghost, Destructive, rê chuột lên nút rồi giữ chuột trái (đang nhấn).
2. Đọc màu nền computed ở trạng thái thường, hover và đang nhấn.

**Expected result:** Default và Destructive: hover mờ 90%, đang nhấn mờ 80%. Secondary: hover mờ 80%, đang nhấn mờ 70%. Outline và Ghost: hover và đang nhấn đều nền `accent`. Khớp Figma `110:337…110:452`.

---

### TC-006-ocean-ready-for-dev-H03
- type: happy_path
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Rê chuột lên Button variant Link rồi giữ chuột trái.

**Expected result:** Chữ không gạch chân, màu không đổi ở cả hai trạng thái (Figma `110:457…110:476`).

---

### TC-006-ocean-ready-for-dev-H04
- type: happy_path
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Mục Icon Button: rê chuột lên một Icon Button có prop `tooltip="In chứng từ"`, rồi rời chuột.
2. Tab tới nút đó bằng bàn phím.
3. Xem accessibility snapshot (`pw snapshot`) của nút.
4. Rê chuột và nhấn giữ trên Icon Button cả 3 variant.

**Expected result:** Tooltip "In chứng từ" hiện khi rê chuột và khi focus bằng bàn phím, ẩn khi rời. Nút có tên "In chứng từ" và không bị đọc lặp tên. Hover/Pressed của Default, Outline, Ghost khớp Figma `110:487…110:585`.

---

### TC-006-ocean-ready-for-dev-H05
- type: happy_path
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Mục Tabs và Tab Line: rê chuột lên một tab chưa chọn, rồi lên tab đang chọn.

**Expected result:** Tab chưa chọn đổi chữ sang màu `foreground` khi rê chuột (Figma `109:5420`, `109:5423`); tab đang chọn không đổi.

---

### TC-006-ocean-ready-for-dev-H06
- type: happy_path
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Mục "Menu, Split Button": bấm phần nhãn "Chi tiền" (Menu=Down).
2. Bấm phần mũi tên.
3. Rê chuột qua các mục, bấm "Sao chép chứng từ".

**Expected result:** Bước 1: log ghi hành động chính, không mở menu. Bước 2: menu "Tạo chứng từ khác" (tên đọc theo nút mũi tên; Lập từ hoá đơn, Sao chép chứng từ, đường ngăn, Nhập khẩu từ Excel) mở dưới nút, cách 4px, mép phải menu trùng mép phải cả nút; cả nút giữ màu hover (State=Open, Figma `113:443`). Mục đang rê tô nền `accent`. Bước 3: log ghi "Sao chép chứng từ", menu đóng.

---

### TC-006-ocean-ready-for-dev-H07
- type: happy_path
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Tab tới phần mũi tên của Split Button, nhấn mũi tên Xuống.
2. Nhấn mũi tên Xuống, Lên, End, Home.
3. Nhấn Esc.
4. Nhấn mũi tên Lên, sau đó Enter.
5. Nhấn Space để mở lại, nhấn Enter.

**Expected result:** Bước 1: menu mở, focus ở mục đầu. Bước 2: focus di chuyển đúng thứ tự, End tới mục cuối, Home về mục đầu. Bước 3: menu đóng, focus về phần mũi tên. Bước 4: menu mở với focus ở mục cuối; Enter ghi log mục cuối và đóng menu, focus về phần mũi tên. Bước 5: Space mở menu, focus ở mục đầu; Enter ghi log mục đầu.

---

### TC-006-ocean-ready-for-dev-H08
- type: happy_path
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Mở Split Button có Menu=Up (giữa màn hình, đủ chỗ cả trên và dưới).

**Expected result:** Menu mở phía trên nút (Figma `116:653`).

---

### TC-006-ocean-ready-for-dev-H09
- type: happy_path
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Lưới danh sách chứng từ mẫu: bấm "Xem ▾" ở dòng PC00125.
2. Rê chuột lên "Xoá", bấm.

**Expected result:** Menu hành động dòng (Figma "Menu / Hành động dòng", trình đọc màn hình đọc tên theo nút: "Xem PC00125") mở dưới ô; ô ở State=Open với nền `accent` (Figma `113:512`). "Xoá" có chữ `destructive`, khi rê chuột nền destructive mờ khoảng 10% và chữ vẫn đọc rõ. Bấm "Xoá" ghi log "Xoá PC00125", menu đóng, ô hết nền accent.

---

### TC-006-ocean-ready-for-dev-H10
- type: happy_path
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Mục Pagination: bấm ô số dòng (đang là 20).
2. Bấm "50".

**Expected result:** Ô số dòng có dáng ô nhập 72×32. Bước 1: menu số dòng mở phía trên ô, "20" có dấu check, ô có viền `ring` (Figma `113:571`). Bước 2: menu đóng, ô hiện 50, log ghi pageSize = 50.

---

### TC-006-ocean-ready-for-dev-H11
- type: happy_path
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Form chứng từ mẫu: mở Lookup "TK Nợ" (`align="start"`) rồi "TK Có (menu căn phải)" (`align="end"`). Ở độ rộng mặc định menu rộng bằng ô nên hai mép trùng nhau; thu ô còn khoảng 160px (DevTools) để thấy khác biệt.

**Expected result:** Align Start: mép trái menu trùng mép trái ô. Align End: mép phải menu trùng mép phải ô (Figma `95:2227`, `117:6746`). Lọc, chọn bằng bàn phím vẫn chạy như trước.

---

### TC-006-ocean-ready-for-dev-H12
- type: happy_path
- test-result: PASS
- test-result-note: ""Chọn đơn vị" đúng (nhóm "Đơn vị kế toán", đơn vị đang chọn checked, đường ngăn, "Quản lý đơn vị", cách nút 8px); chọn "CÔNG TY TNHH AN PHÁT" thì tên header đổi và menu đóng. Nhưng demo App Header trên playground không có dòng log nên không thấy log ghi đơn vị mới."

**Steps:**
1. Mục App Header: bấm tên đơn vị.
2. Bấm một đơn vị khác.

**Expected result:** Bước 1: menu "Đơn vị" mở với nhãn nhóm "Đơn vị kế toán", đơn vị đang chọn có dấu check, có đường ngăn và mục cuối (Figma `112:472`, `114:537`). Bước 2: log ghi đơn vị mới, tên trên header đổi, menu đóng.

---

### TC-006-ocean-ready-for-dev-H13
- type: happy_path
- test-result: PASS
- test-result-note: ""Tài khoản" căn mép phải avatar (lệch 0px), có khối hồ sơ "Trần An / Kế toán trưởng", đường ngăn, 4 mục; avatar có viền ring 2px. Chọn "Đổi mật khẩu" thì menu đóng nhưng không có dòng log nào ghi mục đã chọn (demo App Header không có log)."

**Steps:**
1. Mục App Header: bấm avatar.
2. Bấm một mục trong menu.

**Expected result:** Bước 1: menu "Tài khoản" mở, căn mép phải avatar, có khối hồ sơ (tên, chức danh), đường ngăn và các mục (Figma `112:505`); avatar có viền `ring` (Figma `114:574`). Bước 2: log ghi mục đã chọn, menu đóng.

---

### TC-006-ocean-ready-for-dev-H14
- type: happy_path
- test-result: PASS
- test-result-note: ""Thông báo" 320×304 mở dưới nút cách 8px, nút nền accent, 2 thông báo chưa đọc có chấm. "Đánh dấu đã đọc" làm mất chấm đỏ. Nhưng không có dòng log cho "Đánh dấu đã đọc" và "Xem tất cả thông báo" (demo App Header không có log)."

**Steps:**
1. Mục App Header (có thông báo chưa đọc): xem nút chuông.
2. Bấm nút chuông.
3. Bấm "Đánh dấu đã đọc".
4. Bấm "Xem tất cả thông báo".

**Expected result:** Bước 1: chuông có chấm đỏ (Figma `114:606`). Bước 2: popover "Thông báo" mở dưới nút, nút có nền `accent` (Figma `114:610`); thông báo chưa đọc có chấm xanh (Figma `112:541`). Bước 3: log ghi đánh dấu đã đọc. Bước 4: log ghi xem tất cả.

---

### TC-006-ocean-ready-for-dev-H15
- type: happy_path
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Mục Calendar (giá trị 2026-12-15): xem lịch; sau đó chuyển tới tháng hiện tại để xem ngày hôm nay.
2. Bấm nút tháng sau, rồi tháng trước.
3. Bấm ngày 20.
4. Bấm một ngày mờ của tháng sau (vd 01/01/2027).

**Expected result:** Bước 1: tiêu đề "Tháng 12, 2026", hàng thứ T2…CN, ngày 15 nền `primary`, ngày hôm nay nền `accent`, ngày ngoài tháng chữ `muted-foreground`; kích thước và khoảng cách khớp Figma `95:214`. Bước 2: tiêu đề "Tháng 1, 2027" rồi về "Tháng 12, 2026". Bước 3: log ghi `2026-12-20`. Bước 4: log ghi `2027-01-01`, ngày đó được chọn.

---

### TC-006-ocean-ready-for-dev-H16
- type: happy_path
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Tab vào lưới ngày của Calendar (focus ở ngày đang chọn 15/12/2026).
2. Nhấn lần lượt: mũi tên Phải, Xuống, Home, End, PageDown, Shift+PageDown.
3. Nhấn Enter.

**Expected result:** Focus lần lượt ở 16/12/2026, 23/12/2026, 21/12/2026 (Thứ 2), 27/12/2026 (CN), 27/01/2027, 27/01/2028; tiêu đề đổi theo tháng. Enter ghi log `2028-01-27`.

---

### TC-006-ocean-ready-for-dev-H17
- type: happy_path
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Form chứng từ mẫu: ô "Ngày chứng từ" đang trống. Bấm icon lịch.
2. Bấm ngày 15.

**Expected result:** Bước 1: lịch mở dưới ô, ô ở State=Open (Figma `95:2253`), focus ở hôm nay, bộ chọn của trình duyệt không xuất hiện. Bước 2: ô hiện ngày 15 của tháng hiện tại dạng dd/mm/yyyy, log ghi ngày ISO tương ứng, lịch đóng, focus về ô.

---

### TC-006-ocean-ready-for-dev-H18
- type: happy_path
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Chỉ dùng bàn phím: Tab vào ô ngày đang có `04/12/2026`, nhấn Alt+mũi tên Xuống.
2. Nhấn PageDown, mũi tên Phải, Enter.
3. Gõ đè `20122026` vào ô, Tab ra.

**Expected result:** Bước 1: lịch mở ở tháng 12/2026, focus ở ngày 4. Bước 2: ô hiện `05/01/2027`, lịch đóng, focus về ô. Bước 3: ô hiện `20/12/2026` và log ghi `2026-12-20` (gõ tay vẫn chạy).

---

### TC-006-ocean-ready-for-dev-H19
- type: happy_path
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Mở menu của Split Button, Page Size Select, Entity Switcher; mở lịch của Date Input.
2. Lấy accessibility snapshot (`pw snapshot`) mỗi lần.

**Expected result:** Nút mở có `aria-haspopup` và `aria-expanded=true` khi mở, `false` khi đóng. Menu có role `menu`, mục có role `menuitem`, mục chọn một trong nhiều có role `menuitemradio` kèm trạng thái checked, đường ngăn có role `separator`. Lịch có role `grid`, mỗi ô đọc đủ ngày tháng năm, ngày chọn có `aria-selected=true`, hôm nay có `aria-current=date`.

---

### TC-006-ocean-ready-for-dev-H20
- type: happy_path
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Trong `finny_fe/`: chạy `npm run test:ci`, `npm run lint`, `npm run type-check`, `npm run ui:type-check`, `npm run build`.

**Expected result:** Tất cả pass, lint 0 warning. Bundle của app không chứa code playground.

---

### TC-006-ocean-ready-for-dev-H21
- type: happy_path
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Mục Select của playground: bấm ô "Trạng thái" (đang "Chưa ghi sổ").
2. Rê chuột qua "Đã ghi sổ", bấm.

**Expected result:** Bước 1: danh sách tự vẽ mở dưới ô cách 4px, mép trái trùng mép trái ô, rộng ít nhất bằng ô (không phải danh sách của trình duyệt); ô có viền `ring`; "Chưa ghi sổ" có dấu check; nền popover, viền border, shadow md (dáng Figma `112:447`). Bước 2: mục đang rê nền `accent`; bấm thì ô hiện "Đã ghi sổ", danh sách đóng, focus ở ô, log ghi `Trạng thái: posted`.

---

### TC-006-ocean-ready-for-dev-H22
- type: happy_path
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Chỉ dùng bàn phím: Tab vào ô "Trạng thái", nhấn mũi tên Xuống.
2. Nhấn mũi tên Xuống, Home, End, gõ `d`.
3. Nhấn Enter.
4. Nhấn Space, End, Space.

**Expected result:** Bước 1: danh sách mở, mục đang chọn được trỏ, focus vẫn ở ô. Bước 2: mục trỏ di chuyển đúng thứ tự; gõ `d` nhảy tới mục bắt đầu bằng "Đ" (bỏ dấu). Bước 3: chọn mục đang trỏ, danh sách đóng, log ghi giá trị. Bước 4: Space mở và chọn mục cuối.

---

### TC-006-ocean-ready-for-dev-H23
- type: happy_path
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Lấy accessibility snapshot (`pw snapshot`) của ô "Trạng thái" khi đóng và khi mở bằng mũi tên Xuống.

**Expected result:** Ô có role `combobox`, tên "Trạng thái" lấy từ nhãn, `aria-expanded` false/true; khi mở có `aria-controls` tới danh sách role `listbox`, các mục role `option`, mục đang chọn `aria-selected=true`, `aria-activedescendant` trỏ tới mục đang trỏ.

---

### TC-006-ocean-ready-for-dev-H24
- type: happy_path
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Trong `finny_fe/`: chạy `npm run test:ci -- src/features/product src/mindra-ui/components/select`.

**Expected result:** Test pass, gồm test form tạo sản phẩm chọn "Active" trong danh sách mới rồi gửi `status: ACTIVE` qua react-hook-form `register`, và test form HTML (submit theo `name`, reset về mặc định, gán `select.value` từ code).

---

## EDGE

### TC-006-ocean-ready-for-dev-E01
- type: edge_case
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Thu cửa sổ để Split Button (Menu=Down) nằm sát đáy màn hình, mở menu.
2. Cuộn để Split Button (Menu=Up) nằm sát đỉnh màn hình, mở menu.
3. Thu cửa sổ còn khoảng 760px, mở Account Trigger (align end).

**Expected result:** Bước 1: menu tự lật lên trên. Bước 2: menu tự lật xuống dưới. Bước 3: menu nằm trọn trong màn hình, không tràn mép phải.

---

### TC-006-ocean-ready-for-dev-E02
- type: edge_case
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Lưới mẫu trên playground không nằm trong khung cuộn: dùng DevTools đặt khung bọc bảng `max-height: 160px; overflow: auto`, cuộn xuống dòng cuối, mở menu "Xem ▾" của dòng cuối cùng.
2. Khi menu đang mở, cuộn trang và cuộn khung.

**Expected result:** Bước 1: menu hiện đủ, không bị khung cuộn hoặc ô lưới cắt. Bước 2: menu bám theo nút khi cuộn.

---

### TC-006-ocean-ready-for-dev-E03
- type: edge_case
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Mở menu "Hành động dòng" có một mục bị khoá (vd "Sửa" khi chứng từ đã ghi sổ).
2. Di chuyển bằng mũi tên qua vị trí mục đó; bấm chuột vào mục đó.

**Expected result:** Mục khoá hiện mờ; mũi tên bỏ qua mục khoá; bấm vào không ghi log và menu không đóng.

---

### TC-006-ocean-ready-for-dev-E04
- type: edge_case
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Mở menu "Hành động dòng", nhấn phím `x`.
2. Mở menu có hai mục bắt đầu bằng cùng chữ cái, nhấn chữ đó hai lần.

**Expected result:** Bước 1: focus nhảy tới "Xoá". Bước 2: focus lần lượt qua hai mục đó.

---

### TC-006-ocean-ready-for-dev-E05
- type: edge_case
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Mở menu Split Button, bấm chuột ra vùng trống ngoài menu.
2. Mở lại bằng bàn phím, nhấn Tab.
3. Mở popover Thông báo, bấm ra ngoài.

**Expected result:** Bước 1: menu đóng, không có log. Bước 2: menu đóng, focus sang phần tử kế tiếp sau nút. Bước 3: popover đóng, nút hết nền accent.

---

### TC-006-ocean-ready-for-dev-E06
- type: edge_case
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Mục App Header, demo không có thông báo: xem chuông, bấm mở.

**Expected result:** Chuông không có chấm đỏ; popover hiện câu rỗng truyền qua prop (vd "Không có thông báo mới").

---

### TC-006-ocean-ready-for-dev-E07
- type: edge_case
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Calendar: chuyển tới tháng 8/2026, tháng 2/2026, tháng 2/2028.

**Expected result:** Tháng 8/2026 (ngày 1 là Thứ 7) hiện 6 hàng. Tháng 2/2026 hiện 4 hoặc 5 hàng đúng lịch, có 28 ngày. Tháng 2/2028 có ngày 29.

---

### TC-006-ocean-ready-for-dev-E08
- type: edge_case
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Calendar focus ở 31/12/2026, nhấn mũi tên Phải.
2. Focus ở 29/02/2028, nhấn Shift+PageUp.
3. Focus ở 31/01/2027, nhấn PageDown.

**Expected result:** Bước 1: focus ở 01/01/2027, tiêu đề "Tháng 1, 2027". Bước 2: focus ở 28/02/2027. Bước 3: focus ở 28/02/2027 (ngày cuối của tháng 2).

---

### TC-006-ocean-ready-for-dev-E09
- type: edge_case
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Calendar có min `2026-12-05`, max `2026-12-25`: bấm ngày 4 và ngày 26.
2. Focus ở ngày 5, nhấn mũi tên Trái.

**Expected result:** Ngày ngoài khoảng hiện mờ, bấm không đổi giá trị và không ghi log. Mũi tên không đưa focus ra ngoài khoảng.

---

### TC-006-ocean-ready-for-dev-E10
- type: edge_case
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Ô ngày đang có `15/03/2025`: mở lịch.
2. Gõ `31/02/2026` (ô chuyển Error), mở lịch.

**Expected result:** Bước 1: lịch mở ở "Tháng 3, 2025", focus ở ngày 15. Bước 2: lịch mở ở tháng hiện tại, focus ở hôm nay.

---

### TC-006-ocean-ready-for-dev-E11
- type: edge_case
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Chuyển playground sang theme Dark, mở lần lượt menu Split Button, popover Thông báo, lịch.

**Expected result:** Nền, viền, chữ, mục đang trỏ, mục destructive, ngày chọn và hôm nay dùng màu Dark; không có chữ hay viền mất màu.

---

### TC-006-ocean-ready-for-dev-E12
- type: edge_case
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Mở Select "Loại chứng từ", bấm mục "Giấy báo nợ (khoá)".
2. Mở bằng bàn phím, nhấn mũi tên qua vị trí mục khoá.

**Expected result:** Mục khoá mờ; bấm không đổi giá trị, danh sách vẫn mở; mũi tên bỏ qua mục khoá.

---

### TC-006-ocean-ready-for-dev-E13
- type: edge_case
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Mở Select "Kỳ kế toán" (12 mục, đang chọn Tháng 12/2026).
2. Nhấn Home.
3. Cuộn để ô nằm sát đáy màn hình, mở lại.

**Expected result:** Bước 1: danh sách cao khoảng 8 mục rồi cuộn trong khung, mục đang chọn nằm trong vùng nhìn thấy. Bước 2: cuộn về đầu, mục đầu thấy đủ. Bước 3: danh sách lật lên trên ô.

---

### TC-006-ocean-ready-for-dev-E14
- type: edge_case
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Bấm vào chữ nhãn "Trạng thái" bên trái ô.
2. Chuyển theme Dark, mở Select "Trạng thái".

**Expected result:** Bước 1: ô nhận focus, danh sách không mở (như select gốc). Bước 2: nền, chữ, mục đang trỏ dùng màu Dark.

---

## ERROR

### TC-006-ocean-ready-for-dev-R01
- type: error_case
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Ô ngày đang có `04/12/2026`: mở lịch, di chuyển focus sang ngày khác bằng mũi tên, nhấn Esc.
2. Mở lại lịch, bấm chuột ra ngoài.

**Expected result:** Cả hai lần lịch đóng, ô vẫn `04/12/2026`, không gọi onValueChange. Sau Esc focus về ô.

---

### TC-006-ocean-ready-for-dev-R02
- type: error_case
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Bấm phần mũi tên của Split Button đang disabled.
2. Bấm icon lịch của Date Input đang disabled; focus không vào được ô.

**Expected result:** Không mở menu hay lịch, không có log.

---

### TC-006-ocean-ready-for-dev-R03
- type: error_case
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Gõ `31/02/2026` vào ô ngày (ô Error).
2. Mở lịch, chọn ngày 10.

**Expected result:** Ô hiện ngày 10 của tháng hiện tại dạng dd/mm/yyyy, hết trạng thái Error, log ghi ngày ISO tương ứng.

---

### TC-006-ocean-ready-for-dev-R04
- type: error_case
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Mở Select "Trạng thái", trỏ sang mục khác rồi nhấn Esc.
2. Mở lại, trỏ sang mục khác rồi nhấn Tab.
3. Mở lại, bấm ra ngoài.
4. Bấm và Tab vào Select "Đơn vị tính" (disabled); xem Select "Tài khoản ngân hàng" (Error).

**Expected result:** Bước 1–3: danh sách đóng, giá trị không đổi, không có log; Esc giữ focus ở ô, Tab chuyển focus sang phần tử kế tiếp. Bước 4: ô disabled không mở, không nhận focus, nền `muted`; ô Error có viền `destructive`.
