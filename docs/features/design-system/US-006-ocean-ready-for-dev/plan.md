# Plan: Bổ sung theo bản Ready for dev — trạng thái tương tác, menu, popover, lịch chọn ngày

## Goal

`src/mindra-ui` khớp section "Ready for dev" (Figma `119:765`): thêm trạng thái tương tác mới, có cơ chế popup + Menu +
Popover dùng chung gắn vào Split Button, ô Actions, Pagination, Lookup, App Header, và Calendar thay bộ chọn ngày của
trình duyệt trong Date Input. Không thêm dependency.

## Scope

In scope:
- Token `warning-strong` (snapshot + CSS sinh lại)
- CSS Hover/Pressed của Button, Icon Button, Tabs Trigger, Tab Line; prop `tooltip` của Icon Button
- Hook định vị và đóng popup dùng chung; component `Menu`, `MenuItem`, `MenuSeparator`, `MenuGroup`, `Popover`
- Split Button có menu; `GridActionsCell`; `PageSizeSelect` trong Pagination; Lookup `align`
- App Header: Entity Switcher và Account Trigger có menu; `AppHeaderNotifications` (Notification Trigger + Popover Thông báo)
- `Calendar`; Date Input mở Calendar
- Playground, README thư viện, test

Out of scope:
- Select dùng chung (giữ select gốc)
- Chọn nhanh tháng/năm trong Calendar
- Đổi Tooltip sang hook định vị mới (đang chạy đúng, không có AC)
- Màn hình nghiệp vụ trong app (app chưa dùng các component bị đổi)

## Implementation Tasks

Thứ tự: A → B → C → D → E. Trước mỗi phần, đọc chi tiết node Figma bằng `get_design_context` / `use_figma` để lấy
đúng kích thước, padding, token đang bind.

### A. Token và trạng thái tương tác

- [x] **A1 — Token `warning-strong`**
  - Approach: thêm biến `warning-strong` (Light alias `color/amber/700`, Dark `color/amber/400`) vào collection Color trong snapshot `figma/variables.json`, đặt sau `warning-foreground` đúng thứ tự Figma (xác nhận bằng `use_figma`). Chạy `npm run ui:tokens`. Đổi số đếm Color 41 → 42 trong test. Thêm ô màu vào mục Color của playground (nếu mục đọc từ snapshot thì tự có).
  - Test: TC-H01
  - Files: `src/mindra-ui/figma/variables.json`, `src/mindra-ui/styles/tokens/color.css` (sinh ra), `src/mindra-ui/scripts/token-builders.test.ts`
  - Ghi chú: TC-001-H03 của US-001 ghi Color 41 là kết quả lúc đó; không sửa TC cũ, TC-006-H01 thay thế cho số mới.

- [x] **A2 — Button Pressed, Secondary hover, Link**
  - Approach: `button.module.css` thêm `:active` cho từng variant (Default/Destructive 80%, Secondary 70%, Outline/Ghost `accent`; nút disabled có `pointer-events: none` nên không cần `:not(:disabled)`); Secondary hover đổi sang secondary mờ 80% (`color-mix(in oklch, …)` như Default); bỏ `.link:hover` gạch chân và `text-underline-offset`. Unit test đọc source CSS qua `testing/css-rules.ts`; màu thật kiểm bằng browser (TC-H02, H03).
  - Test: TC-H02, TC-H03
  - Files: `src/mindra-ui/components/button/button.module.css`

- [x] **A3 — Icon Button: tooltip, Hover/Pressed**
  - Approach: prop `tooltip?: string`; kiểu props là union: hoặc `aria-label` hoặc `tooltip` (bắt buộc có một trong hai). Có `tooltip` thì bọc `<Tooltip content={tooltip} role="label">`. Tooltip thêm prop `as: 'description' | 'label'` (mặc định description): `label` gắn `aria-labelledby` thay cho `aria-describedby`, tránh đọc tên hai lần. Hover/Pressed lấy từ Button (A2); đối chiếu Figma `110:487…110:585`, bổ sung CSS nếu lệch.
  - Test: TC-H04; unit: tên nút = tooltip, tooltip hiện khi hover/focus, không có describedby trùng
  - Files: `src/mindra-ui/components/icon-button/icon-button.tsx`, `icon-button.test.tsx`, `src/mindra-ui/components/tooltip/tooltip.tsx`, `tooltip.test.tsx`

- [x] **A4 — Tabs Trigger, Tab Line hover**
  - Approach: `:hover` trên tab `aria-selected='false'` đổi `color` sang `--mindra-foreground`.
  - Test: TC-H05
  - Files: `src/mindra-ui/components/tabs/tabs.module.css`

### B. Popup và Menu dùng chung

- [x] **B1 — Định vị popup (hướng, căn, tự lật, không bị cắt)**
  - Approach:
    - `utils/popup-position.ts`: hàm thuần `getPopupPosition({ anchor, popup, viewport, side, align, offset })` → `{ top, left, side }`. `side`: `bottom | top`; `align`: `start | end`. Không đủ chỗ ở `side` mà bên kia đủ thì lật; sau đó kẹp `left` vào trong viewport.
    - `hooks/use-anchored-position.ts`: khi mở, trong `useLayoutEffect` đo nút và popup, ghi thẳng `top/left` vào `style` của popup (`position: fixed`, không setState, không loop render) và `data-side` để CSS biết hướng thực tế; cập nhật lại khi cuộn (listener capture) và resize, gỡ khi đóng.
  - Test: TC-H08, TC-E01, TC-E02; unit: bảng case cho `getPopupPosition` (bottom/top × start/end, lật khi thiếu chỗ, kẹp mép phải)
  - Files: `src/mindra-ui/utils/popup-position.ts` (+ test), `src/mindra-ui/hooks/use-anchored-position.ts`, `src/mindra-ui/hooks/index.ts`, `src/mindra-ui/utils/index.ts`

- [x] **B2 — `Menu`, `MenuItem`, `MenuSeparator`, `MenuGroup` (giao diện)**
  - Approach: thư mục `components/menu/`.
    - `Menu`: props `trigger` (một ReactElement, được clone thêm `aria-haspopup="menu"`, `aria-expanded`, `aria-controls`, `onClick`, `onKeyDown`, `ref`; handler gốc của trigger vẫn chạy), `side`, `align`, `label` (tên menu), `children`.
    - `MenuItem`: `children`, `icon?`, `variant: 'default' | 'destructive'`, `disabled?`, `onSelect?`; `checked?: boolean` + `type?: 'checkbox' | 'radio'` → role `menuitemcheckbox`/`menuitemradio` kèm `aria-checked` và icon check.
    - `MenuSeparator` (role separator, khung 9px + line 1px `border`), `MenuGroup` (nhãn xs medium muted, `role="group"` + `aria-labelledby`), `MenuHeader` (nội dung tự do không focus được, dùng cho khối hồ sơ tài khoản).
    - CSS theo Figma `112:349…112:367`: item 32px, padding 6/8, gap 8, `radius-md`; hover/focus nền `accent` chữ `accent-foreground`; destructive chữ `destructive`, hover nền `color-mix(destructive 10%)`. Khung: padding 4, nền `popover`, viền `border`, `radius-md`, `shadow-md`.
  - Test: TC-H06, TC-H09, TC-H19, TC-E11
  - Files: `src/mindra-ui/components/menu/{menu.tsx,menu-item.tsx,menu.module.css,menu-context.ts,index.ts}`, `src/mindra-ui/components/index.ts`

- [x] **B3 + B4 — Bàn phím và ARIA của Menu**
  - Approach: theo WAI-ARIA Menu Button. Focus thật di chuyển vào mục (roving: chỉ mục đang trỏ `tabIndex=0`). Hàm thuần trong `components/menu/menu-navigation.ts`: `getNextEnabledIndex(items, from, step)` (bỏ qua disabled, vòng), `findTypeaheadIndex(labels, from, char)` (so sánh không dấu bằng `normalizeSearchText` có sẵn, lặp vòng khi gõ lại cùng chữ). Trigger: Enter/Space/ArrowDown → mở + mục đầu; ArrowUp → mở + mục cuối. Trong menu: ArrowUp/Down, Home/End, chữ cái, Enter/Space chọn, Esc đóng + focus trigger, Tab đóng (không chặn Tab để focus đi tiếp). Mục đăng ký qua context theo thứ tự render.
  - Test: TC-H07, TC-E03, TC-E04, TC-H19; unit: hàm điều hướng; RTL: chuỗi phím trên trigger và trong menu, role/aria-expanded
  - Files: `src/mindra-ui/components/menu/menu-navigation.ts` (+ test), `menu.test.tsx`

- [x] **B5 — Chọn mục và đóng khi bấm ra ngoài**
  - Approach: `hooks/use-dismiss.ts`: khi mở, lắng nghe `pointerdown` trên document (bỏ qua trong trigger và popup) và `keydown` Esc → `onDismiss`. Menu: chọn mục gọi `onSelect` rồi đóng và trả focus về trigger; mục disabled không gọi gì và không đóng.
  - Test: TC-H06, TC-E05; RTL: bấm ngoài đóng, không gọi onSelect
  - Files: `src/mindra-ui/hooks/use-dismiss.ts` (+ test), `src/mindra-ui/components/menu/menu.tsx`
  - Thêm khi làm: hook `usePopup` gom phần chung của Menu và Popover (ref, trạng thái mở, định vị, đóng); `useDismiss` dùng `useEffectEvent` (React 19.2+).

- [x] **Popover dùng chung** (nền cho C7 và D5)
  - Approach: `components/popover/`: `Popover` với `trigger` (clone giống Menu, `aria-haspopup="dialog"`, `aria-expanded`), `isOpen`/`onOpenChange` tuỳ chọn để điều khiển từ ngoài, `side`, `align`, `label`; nội dung role `dialog` không modal, dùng `useAnchoredPosition` + `useDismiss`, Esc trả focus về trigger. Khung giống Menu (nền popover, viền, radius-md, shadow-md), padding do nội dung quyết định.
  - Test: TC-H14, TC-E05
  - Files: `src/mindra-ui/components/popover/{popover.tsx,popover.module.css,popover.test.tsx,index.ts}`

### C. Các nơi dùng menu và popover

- [x] **C1 — Split Button có menu**
  - Approach: thay `onMenuClick`/`isMenuOpen` bằng `menu: ReactNode` (các `MenuItem`) và `menuSide: 'down' | 'up'` (map sang `side` bottom/top), `menuLabel` giữ làm tên phần mũi tên. Phần mũi tên là trigger của `Menu`, căn `start` theo mép trái cả nhóm (anchor = root của Split Button). Trạng thái Open: CSS `[aria-expanded='true']` theo Figma `113:443`, `113:481`. Xoá prop cũ, cập nhật test.
  - Test: TC-H06, TC-H07, TC-H08, TC-R02
  - Files: `src/mindra-ui/components/split-button/{split-button.tsx,split-button.module.css,split-button.test.tsx}`
  - Thêm khi làm: Figma State=Open/Hover tô cả nút (primary 90% / accent), menu căn mép phải cả nhóm, cách 4px. `FormFooter` đang dùng `onSaveAndNewMenu` nên đổi sang `saveAndNewMenu` (MenuItem, menu mở lên vì thanh nằm ở đáy).
  - Files thêm: `src/mindra-ui/blocks/form-footer/{form-footer.tsx,form-footer.test.tsx}`

- [x] **C2 — Ô Actions của lưới**
  - Approach: `GridActionsCell` (`label` vd "Xem", `menuLabel` vd "Hành động dòng PC00125", `children` là MenuItem): `<td>` loại `actions` chứa nút ghost "label ▾" làm trigger Menu (align `end` hoặc `start` theo Figma `113:512`). Ô ở State=Open: `td:has([aria-expanded='true'])` nền `accent`. Callback kèm dòng do caller gắn vào `onSelect` của từng MenuItem.
  - Test: TC-H09, TC-E02, TC-E03
  - Files: `src/mindra-ui/components/data-grid/{actions-cell.tsx,data-grid.module.css,actions-cell.test.tsx,index.ts}`

- [x] **C3 — Page Size Select trong Pagination**
  - Approach: `components/page-size-select/`: props `value`, `options: number[]`, `onValueChange`, `id`, `aria-labelledby`. Trigger là `<button>` dáng ô nhập 72×32 (dùng `input-group.module.css` + chevron), Menu `side="top"`, các mục `type="radio"` có `checked` cho giá trị đang chọn; viền `ring` khi `[aria-expanded='true']` (Figma `113:563`, `113:571`, menu `112:447`). Pagination thay `Select` bằng `PageSizeSelect`; nhãn "Số dòng" nối qua `aria-labelledby` (nhãn + giá trị).
  - Test: TC-H10, TC-H19
  - Files: `src/mindra-ui/components/page-size-select/*`, `src/mindra-ui/components/pagination/{pagination.tsx,pagination.test.tsx}`

- [x] **C4 — Lookup align**
  - Approach: prop `align?: 'start' | 'end'` (mặc định start). `LookupMenu` bỏ `position: absolute`, dùng `useAnchoredPosition` (anchor = khung ô, `side="bottom"`, có tự lật). Giữ nguyên logic combobox, đóng khi blur như cũ.
  - Test: TC-H11, TC-E02; RTL: các test Lookup cũ vẫn pass
  - Files: `src/mindra-ui/components/lookup/{lookup.tsx,lookup-menu.tsx,lookup.module.css,lookup.test.tsx}`

- [x] **C5 — Entity Switcher**
  - Từ review mốc 2: bọc các mục dưới nhãn nhóm bằng `role="group"` + `aria-labelledby` để trình đọc màn hình gắn nhãn nhóm.
  - Approach: `AppHeaderEntity` thay `onClick` bằng `children` (MenuGroup + MenuItem `type="radio"` + MenuSeparator…) và dùng nút hiện có làm trigger Menu (`align="start"`); trạng thái Open theo Figma `114:537`.
  - Test: TC-H12, TC-H19
  - Files: `src/mindra-ui/blocks/app-header/{app-header.tsx,app-header.module.css,app-header.test.tsx}`

- [x] **C6 — Account Trigger**
  - Approach: `AppHeaderAvatar` thay `onClick` bằng `name`, `jobTitle` (khối hồ sơ trong `MenuHeader`) và `children` (các mục); Menu `align="end"`; viền `ring` khi mở (Figma `114:574`, menu `112:505`).
  - Test: TC-H13, TC-E01
  - Files: như C5

- [x] **C7 — Notification Trigger + Popover Thông báo**
  - Thêm khi làm (mốc 3): popup trong App Header cách trigger 8px (Figma) qua biến `--popup-gap` (mặc định 4px) — Menu, Popover, Lookup đều đọc biến này. `MenuGroup` (`role="group"` + `aria-labelledby`, review mốc 2 M4) thay cho nhãn nhóm đơn lẻ. `Menu` có thêm prop `label` khi tên menu khác tên nút (Page Size Select: nút "Số dòng/trang: 50", menu "Số dòng/trang"). Chấm chưa đọc của chuông vẽ bằng `::after` theo `data-unread`; mỗi thông báo chưa đọc có chấm `role="img"` đọc `unreadLabel`; danh sách dài cuộn trong popover (cao tối đa 320px).
  - Approach: `AppHeaderNotifications`: props `label` (tên nút), `title`, `markAllLabel`, `onMarkAllRead`, `notifications: { id, title, time, isUnread }[]`, `onNotificationClick?`, `emptyText`, `viewAllLabel`, `onViewAll`. Trigger: IconButton ghost chuông + chấm `destructive` 8px viền `background` khi có mục `isUnread`; Open nền `accent` (Figma `114:606`, `114:610`). Nội dung trong `Popover` 320px theo Figma `112:541`: header (title sm semibold + nút link xs medium `primary`), danh sách (chấm `primary` 8px cho chưa đọc), footer link `primary`; rỗng thì hiện `emptyText`.
  - Test: TC-H14, TC-E05, TC-E06
  - Files: `src/mindra-ui/blocks/app-header/{app-header-notifications.tsx,app-header-notifications.module.css,app-header-notifications.test.tsx,index.ts}`

### D. Lịch chọn ngày

- [x] **D1 + D2 — Calendar hiển thị và chọn bằng chuột**
  - Approach: `components/calendar/`.
    - `calendar-month.ts` hàm thuần trên ngày ISO (tính bằng `Date.UTC`, không phụ thuộc múi giờ): `getMonthWeeks(year, month)` → 4–6 tuần, mỗi tuần 7 ngày bắt đầu Thứ 2, gồm ngày tháng trước/sau; `addDays`, `addMonths` (kẹp về ngày cuối tháng), `addYears`, `startOfWeek`, `endOfWeek`, `getTodayIso()`.
    - `Calendar`: props `value`, `defaultMonth`, `onValueChange`, `min`, `max`, nhãn có mặc định tiếng Việt (`weekdayLabels`, `formatMonthTitle`, `formatDayLabel`, `previousMonthLabel`, `nextMonthLabel`). Header: 2 IconButton outline 28px + tiêu đề sm medium; bảng ngày role `grid`. CSS theo Figma `95:214` (padding 12, gap 8, ô 32px, gap 2, chọn `primary`, hôm nay `accent`, ngoài tháng `muted-foreground`).
  - Test: TC-H15, TC-E07; unit: lưới tháng (8/2026 sáu hàng, 2/2026, 2/2028 nhuận), thêm tháng kẹp ngày cuối
  - Files: `src/mindra-ui/components/calendar/{calendar.tsx,calendar-month.ts,calendar.module.css,index.ts}` (+ test)

- [x] **D3 — Bàn phím và ARIA của Calendar**
  - Approach: roving tabindex trên nút ngày; hàm thuần `getNextFocusDate(date, key, shiftKey)` cho mũi tên, Home/End, PageUp/PageDown, Shift+PageUp/PageDown; đổi tháng đang xem khi focus ra khỏi tháng. Ô có `aria-label` đọc đủ ngày (vd "Thứ Ba, 15 tháng 12, 2026"), `aria-selected`, `aria-current="date"`.
  - Test: TC-H16, TC-E08, TC-H19; unit: `getNextFocusDate`; RTL: chuỗi phím, Enter gọi onValueChange
  - Files: như D1

- [x] **D4 — Calendar độc lập, min/max**
  - Approach: ngày ngoài [min, max] `disabled` (bấm không gọi gì); điều hướng phím kẹp vào khoảng.
  - Test: TC-E09
  - Files: như D1

- [x] **D5 + D6 — Date Input mở Calendar**
  - Thêm khi làm (mốc 4): Figma State=Open căn lịch theo **mép phải** ô (x = -90), cách 4px. `usePopup` có `returnFocusRef` (focus về ô, không về nút icon); `PopoverPanel` tách từ `Popover` cho popup không có trigger riêng. Calendar 250×262 đúng Figma (khoảng cách 8px dưới hàng thứ). Date Input nhận thêm `min`, `max`, `calendarLabels`.
  - Từ review mốc 2: Popover chưa có `isOpen`/`onOpenChange` và `returnFocusRef`; thêm ở bước này (TDD).
  - Approach: bỏ input date ẩn và `showPicker()` (xoá `.picker`). Icon lịch là trigger của `Popover` chứa `Calendar` (`isOpen` điều khiển từ Date Input); Alt+ArrowDown trên ô cũng mở. Khi mở focus vào ngày đang chọn hoặc hôm nay; ô hợp lệ → tháng của giá trị, ô lỗi → tháng hiện tại. Chọn ngày: `setDraft(null)`, commit ISO, đóng, focus về ô. Esc/bấm ngoài: đóng không đổi giá trị, Esc trả focus về ô (khác mặc định của Popover nên truyền `returnFocusRef`). State=Open: CSS theo Figma `95:2253`. Gõ tay giữ nguyên.
  - Test: TC-H17, TC-H18, TC-E10, TC-R01, TC-R02, TC-R03
  - Files: `src/mindra-ui/components/date-input/{date-input.tsx,date-input.module.css,date-input.test.tsx}`

### E. Playground và tài liệu

- [x] **E1 — Playground**
  - Approach: thêm/đổi demo kèm log callback: Button và Icon Button (trạng thái, tooltip), Tabs; Menu đủ loại mục (có mục disabled, hai mục cùng chữ cái đầu); Split Button Down/Up và disabled; lưới danh sách có cột "Xem ▾" và một mục bị khoá, khung có thanh cuộn; Pagination; Lookup start/end; App Header đủ 3 trigger (có và không có thông báo); Calendar (min/max); form chứng từ mẫu dùng Date Input mở lịch.
  - Test: tất cả TC browser
  - Files: `src/mindra-ui/playground/sections/{components-section.tsx,component-demos.tsx,blocks-section.tsx,list-grid-demo.tsx,form-demo.tsx,voucher-demo.tsx}`, `src/mindra-ui/playground/sample-data.ts`

- [x] **Tài liệu**
  - Approach: README thư viện thêm Menu, Popover, Calendar, PageSizeSelect, GridActionsCell, AppHeaderNotifications và API đổi của SplitButton, AppHeaderEntity, AppHeaderAvatar, DateInput, IconButton; cập nhật `index.md` của group.
  - Files: `src/mindra-ui/README.md`, `docs/features/design-system/index.md`

## Architecture Notes

- Không thêm dependency, không dùng CSS anchor positioning (Firefox/Safari cũ chưa hỗ trợ đủ). Popup `position: fixed`, toạ độ tính bằng JS như Tooltip — thoát được khung cuộn và lưới.
- Tách 3 lớp: hàm thuần (`getPopupPosition`, điều hướng menu, lưới tháng — unit test dễ), hook (`useAnchoredPosition`, `useDismiss`), component. Lookup chỉ dùng `useAnchoredPosition` (giữ focus trong ô theo combobox); Menu và Popover dùng cả hai.
- `useAnchoredPosition` ghi style trực tiếp vào DOM trong layout effect để không render lại khi cuộn và tránh lỗi React Compiler (setState trong effect).
- Trigger được truyền dưới dạng element và clone thêm props (giống Tooltip), handler gốc vẫn chạy. Trạng thái Open của trigger style bằng `[aria-expanded='true']`, không thêm prop.
- Đổi API (breaking) của SplitButton, AppHeaderEntity, AppHeaderAvatar, DateInput: app chưa dùng, prop cũ xoá hẳn.
- Danh sách chọn một (số dòng, đơn vị) dùng `menuitemradio` theo WAI-ARIA; story AC B4 đã cập nhật.

## Proof Expected

- Unit: `getPopupPosition`, điều hướng menu (bỏ disabled, vòng, gõ chữ không dấu), `useDismiss`, lưới tháng và `getNextFocusDate`, token count 42.
- Integration (RTL): Menu bàn phím/ARIA/chọn/đóng; Split Button; GridActionsCell; Pagination + PageSizeSelect; Lookup align; App Header 3 trigger; Popover; Calendar; Date Input mở/chọn/Esc/gõ tay; Icon Button tooltip.
- E2E: TC-006 trên playground bằng `.claude/bin/pw` (Chrome), Release phase.
- Quality gate: `npm run test:ci`, `lint`, `type-check`, `ui:type-check`, `build`.
