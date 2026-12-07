---
user_story:
  id: US-002-ocean-core-components
  group: design-system
  title: "Component cốt lõi Ocean và chuyển toàn bộ app sang dùng, xoá bộ UI cũ"
  goal: "Developer dựng màn hình bằng các component cốt lõi khớp Figma; người dùng thấy mọi nút, ô nhập, thẻ, nhãn… của app đúng thiết kế Ocean và dùng được bằng bàn phím."
  actor: "Developer frontend và người dùng cuối của finny_fe"
  status: DRAFT
  acceptance_criteria:
    - "Button có đủ 6 variant (Default, Secondary, Outline, Ghost, Destructive, Link) × 3 size (sm 28px, md 32px, lg 36px), hiện được icon trước label, trạng thái disabled mờ và không bấm được; mặc định type=button; có helper để link hiển thị giống button"
    - "Icon Button có 3 variant (Default, Outline, Ghost) × 2 size (sm, md), chỉ chứa icon; TypeScript báo lỗi nếu thiếu aria-label"
    - "Split Button (Default, Outline): bấm phần chính gọi hành động chính; bấm mũi tên mở danh sách lựa chọn; dùng được bằng bàn phím (Enter/Space mở, mũi tên Lên/Xuống di chuyển, Enter chọn, Esc đóng và trả focus về nút) — phần menu chuyển sang US-006-ocean-ready-for-dev (2026-12-07)"
    - "Input hiển thị đúng 4 trạng thái Default, Focus, Error, Disabled của Figma; trạng thái Error bật khi aria-invalid=true; hiện được icon đầu ô"
    - "Checkbox có Unchecked, Checked, Indeterminate; bấm vào label cũng đổi trạng thái; dùng input checkbox gốc nên Space bật/tắt và trình đọc màn hình đọc đúng trạng thái"
    - "Switch có Off, On; role=switch với aria-checked đúng; Space bật/tắt"
    - "Badge có đủ 7 variant: Default, Secondary, Outline, Destructive, Success, Warning, Info"
    - "Tooltip hiện khi rê chuột hoặc focus bằng bàn phím vào phần tử gắn tooltip, ẩn khi rời chuột, blur hoặc bấm Esc; nội dung được gắn với phần tử qua aria-describedby"
    - "Tabs (dạng khối) và Tab Line (gạch chân) hiển thị đúng trạng thái Active/Inactive; dùng role tablist/tab/tabpanel; mũi tên Trái/Phải chuyển tab"
    - "Card hiển thị title, description, nội dung và vùng action theo Figma"
    - "Dialog mở dạng modal với lớp phủ màu overlay; focus nằm trong dialog khi mở; Esc hoặc nút đóng sẽ đóng và trả focus về phần tử đã mở dialog; có title, description và vùng action"
    - "Field ghép label + control + thông báo lỗi; hiện dấu bắt buộc khi Required; Layout Vertical (label trên) hoặc Horizontal (label 120px bên trái); thông báo lỗi có role=alert và gắn với control qua aria-describedby"
    - "Callout có 4 tone Info, Success, Warning, Destructive với icon tương ứng (info, check-circle, alert-triangle) và title + description; Destructive dùng role=alert, các tone khác role=status"
    - "Có Select (select gốc) và Skeleton theo style Ocean (dùng token của Input và muted) để thay NativeSelect và Skeleton cũ, vì Figma chưa có thiết kế"
    - "Toàn bộ 16 file trong app đang import @/components/ui chuyển sang import từ @mindra-ui; giao diện các trang hiện có dùng component Ocean; trạng thái sản phẩm dùng Badge variant phù hợp"
    - "Thư mục src/components/ui bị xoá; không còn file nào import @/components/ui"
    - "Toàn bộ test hiện có của app vẫn pass sau khi chuyển"
    - "Playground của thư viện có mục cho từng component trên, hiển thị đủ mọi variant, size và state như trang Components của Figma"
  steps:
    - "Developer import component từ '@mindra-ui' và truyền variant/size/state qua props"
    - "Người dùng thao tác trên các trang hiện có (đăng nhập, danh sách sản phẩm, tạo sản phẩm, chi tiết) bằng chuột và bàn phím"
    - "Developer chạy playground (npm run ui:dev) để so sánh từng component với Figma"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    notes: "Mọi component làm được bằng React + CSS Modules + API trình duyệt gốc (dialog element, popover/anchor hoặc định vị bằng JS cho Tooltip và menu của Split Button), không cần thêm dependency. Figma không có thiết kế cho Select và Skeleton đang được app dùng, nên phải tự style theo tokens."
    evidence:
      - "Figma component sets: Button 2:121 (Variant×Size, 18), Icon Button 2:140 (6), Split Button 16:428 (2), Input 2:157 (4 states), Checkbox 2:180 (3), Switch 2:185 (2), Badge 2:172 (7), Tooltip 2:186, Tabs Trigger 2:192 + Tabs 2:193, Tab Line 3:178, Card 2:200, Dialog 2:205, Field 3:173 (Vertical/Horizontal, Required, Control swap), Callout 35:281 (4 tones)"
      - "Figma Component tokens: button/*, input/*, card/*, badge/*, dialog/*, checkbox/*, switch/*, tabs/*, tooltip/* (collection 1:6)"
      - "finny_fe/src/components/ui/: badge, button, button-variants, card, field, icons, input, label, native-select, skeleton"
      - "16 file import @/components/ui: src/components/common/{error-state,list-skeleton,locale-switcher,not-found-state}.tsx, src/features/auth/components/{login-form,logout-button,user-menu}.tsx, src/features/product/components/{create-product-form,product-list,product-search,product-status-badge,view-mode-toggle}.tsx, src/pages/{home-page,login-page,product-detail-page,products-page}.tsx"
      - "create-product-form.tsx dùng NativeSelect/NativeSelectOption; list-skeleton.tsx và product-detail-page.tsx dùng Skeleton; user-menu, not-found-state, home-page, products-page, product-detail-page dùng buttonVariants cho Link"
    gaps:
      - "Select và Skeleton chưa có thiết kế Figma, phải tự style theo tokens"
      - "Chưa có primitive định vị (Tooltip, menu của Split Button) — làm trong src/mindra-ui, không dùng thư viện ngoài"
    last_verified: 2026-12-04
  notes: "Phụ thuộc US-001 (tokens, icons, alias @mindra-ui, playground). ViewModeToggle hiện dùng 2 Button có icon; có thể chuyển sang Icon Button hoặc Tabs, giữ nguyên hành vi."
  open_questions_for_po:
    - question: "Figma chưa có Select (dropdown chọn) và Skeleton (khung chờ tải) nhưng app đang dùng. Designer có bổ sung vào Figma không, hay mình tự style theo tokens Ocean?"
      why_it_matters: "Nếu designer sẽ bổ sung thì nên chờ để khỏi làm lại."
      best_guess: "Tự style: Select giống Input (cao 32px, viền input, icon chevron-down), Skeleton dùng màu muted bo radius-md. Cập nhật khi Figma có thiết kế."
      answered: non-blocking
      answer: "2026-12-04: đồng ý theo best guess."
    - question: "Split Button trong app hiện chưa có chỗ dùng. Danh sách lựa chọn (vd phiếu chi, ủy nhiệm chi) có cần hiện icon hoặc mô tả từng dòng không?"
      why_it_matters: "Quyết định API của menu (chỉ label hay label + icon + mô tả)."
      best_guess: "Mỗi lựa chọn có label và icon tuỳ chọn, chưa có mô tả."
      answered: non-blocking
      answer: "2026-12-04: đồng ý theo best guess."
---

# US-002 Component cốt lõi Ocean

**Status:** planned
**Lane:** normal

## Product Contract

Sau story này thư viện `src/mindra-ui/` có 14 component cốt lõi theo Figma, cộng Select và Skeleton. App không còn dùng
`src/components/ui/`: thư mục này bị xoá và mọi chỗ dùng chuyển sang `@mindra-ui`.

Xem library contract ở [design-system/index.md](../index.md).

## Scope từ Figma

| Component | Figma node | Props / variants | Ghi chú a11y |
| --- | --- | --- | --- |
| Button | 2:121 | variant × size, icon, disabled | type=button mặc định |
| Icon Button | 2:140 | variant × size, icon | aria-label bắt buộc |
| Split Button | 16:428 | variant, label, options | menu button pattern |
| Input | 2:157 | state, icon | aria-invalid → Error |
| Checkbox | 2:180 | checked / indeterminate | input gốc |
| Switch | 2:185 | checked | role=switch |
| Badge | 2:172 | 7 variant | — |
| Tooltip | 2:186 | label | aria-describedby, Esc |
| Tabs + Tabs Trigger | 2:193, 2:192 | items, value | tablist, phím mũi tên |
| Tab Line | 3:178 | items, value | tablist, phím mũi tên |
| Card | 2:200 | title, description, content, action | — |
| Dialog | 2:205 | title, description, actions | dialog element, trả focus |
| Field | 3:173 | label, required, layout, error | role=alert, aria-describedby |
| Callout | 35:281 | tone, title, description | alert / status |
| Select, Skeleton | — (chưa có Figma) | — | select gốc |

## Design Notes

- UI surfaces: 16 file kể ở evidence, playground của thư viện.
- Không thay đổi API, dữ liệu hay route nghiệp vụ.

## Validation

| Layer       | Proof required | Status   |
| ----------- | -------------- | -------- |
| Unit        | Test từng component: variant/size/state class, a11y role/aria, tương tác bàn phím (Testing Library + user-event) | not run |
| Integration | Test hiện có của auth và product pass sau khi chuyển; grep không còn @/components/ui | not run |
| E2E         | Browser: đăng nhập, xem danh sách, tạo sản phẩm, chi tiết bằng chuột và bàn phím; playground so với screenshot Figma | not run |
| Platform    | — | not run |
| Release     | Build production thành công | not run |

## Harness Delta

Chưa có.

## Evidence

Bổ sung sau khi validate.

## Open questions for PO

1. **(non-blocking) Figma chưa có Select và Skeleton nhưng app đang dùng. Designer có bổ sung không, hay tự style theo tokens Ocean?**
   Why it matters: Nếu designer sẽ bổ sung thì nên chờ để khỏi làm lại.
   Best guess: Tự style: Select giống Input (cao 32px, viền input, icon chevron-down), Skeleton dùng màu muted bo radius-md. Cập nhật khi Figma có thiết kế.
   **Answer (2026-12-04):** đồng ý theo best guess.
2. **(non-blocking) Danh sách lựa chọn của Split Button có cần icon hoặc mô tả từng dòng không?**
   Why it matters: Quyết định API của menu.
   Best guess: Mỗi lựa chọn có label và icon tuỳ chọn, chưa có mô tả.
   **Answer (2026-12-04):** đồng ý theo best guess.
