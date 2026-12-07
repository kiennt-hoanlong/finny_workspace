---
user_story:
  id: US-001-ocean-foundations
  group: design-system
  title: "Nền tảng thư viện Ocean: tokens, typography, icons và chuyển app sang theme Ocean"
  goal: "Developer có bộ tokens, typography và icons khớp 1:1 với Figma để dựng mọi component sau này; người dùng thấy app mang giao diện Ocean thống nhất với thiết kế."
  actor: "Developer frontend (dùng thư viện) và người dùng cuối của finny_fe (thấy giao diện)"
  status: DONE
  acceptance_criteria:
    - "Mọi CSS variable của 5 collection Figma có mặt dưới dạng --mindra-* theo quy tắc đặt tên của library contract, đủ số lượng: Primitives 82, Color 41, Dimension 42, Layout 13, Component 49; giá trị khớp Figma (màu hex, kích thước px quy ra rem theo gốc 16px)"
    - "Biến semantic trong collection Color trỏ tới biến primitive (alias) đúng như Figma, không chép lại mã màu"
    - "Khi phần tử html có data-theme=\"dark\", toàn bộ 41 biến semantic nhận giá trị mode Dark của Figma; khi data-theme=\"light\" hoặc không đặt, nhận giá trị Light"
    - "Biến Layout đổi giá trị theo độ rộng màn hình: dưới 768px dùng Mobile, từ 768px đến 1279px dùng Tablet, từ 1280px dùng Desktop"
    - "Có class typography cho đủ 20 text styles (vd .mindra-text-sm-medium, .mindra-heading-h1, .mindra-code-sm), font, cỡ chữ, line-height và độ đậm khớp Figma; cỡ heading lấy từ biến Layout nên thay đổi theo màn hình"
    - "Có 5 biến shadow --mindra-shadow-xs đến --mindra-shadow-xl, giá trị khớp effect styles Figma"
    - "Import được đủ 53 icon từ @mindra-ui (vd PlusIcon, ChevronDownIcon, BanknoteIcon), hình vẽ khớp Figma, màu theo currentColor, mặc định aria-hidden, cỡ chỉnh được qua prop"
    - "Mọi trang hiện có của app (home, login, products, product detail, new product, not found) hiển thị font Inter và bảng màu Ocean (primary = brand/700), không còn font Geist và không còn biến màu cũ (--primary, --background… không prefix)"
    - "Playground của thư viện (src/mindra-ui/playground, chạy bằng npm run ui:dev) hiển thị: bảng màu primitive, màu semantic ở cả Light và Dark (có nút chuyển theme trong playground), thang spacing, radius, border-width, 20 typography, 5 shadow, 53 icon có tên"
    - "Playground tách hẳn khỏi app: có Vite config và index.html riêng, không phải route của app, không có trong bundle production của app (build app xong không chứa code playground), app không import playground"
    - "Lint báo lỗi khi một file trong src/mindra-ui import từ ngoài src/mindra-ui hoặc import package khác react/react-dom; lint báo lỗi khi code ngoài src/mindra-ui import sâu vào file bên trong src/mindra-ui thay vì qua @mindra-ui"
    - "src/mindra-ui type-check độc lập bằng tsconfig riêng chỉ chứa src/mindra-ui (không có alias @/ của app)"
    - "Chữ mặc định của mọi trang là text/base/regular (Inter 14px, line-height 20px, weight 400) — bổ sung ở Release 2026-12-04, theo base.css đang ship"
  steps:
    - "Developer import '@mindra-ui/styles/index.css' ở entry của app"
    - "Developer dùng biến --mindra-* và class typography khi viết CSS Module"
    - "Developer import icon từ '@mindra-ui'"
    - "Người dùng mở các trang hiện có và thấy giao diện Ocean"
    - "Developer chạy playground (npm run ui:dev) để tra cứu tokens và icons"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    notes: "Stack hiện tại (React 19, Vite 8, CSS Modules, TypeScript strict) đáp ứng đủ. Giá trị đã đọc đầy đủ qua Figma MCP. Cần thêm font, alias và lint rule; các component cũ phải chuyển sang biến --mindra-* ngay trong story này để không vỡ giao diện trước US-002."
    evidence:
      - "Figma variable collections: Primitives VariableCollectionId:1:2 (82, mode Value), Color 1:3 (41, Light/Dark), Dimension 1:4 (42), Layout 1:5 (13, Mobile/Tablet/Desktop), Component 1:6 (49)"
      - "Figma: 20 local text styles (text/{xs,sm,base,lg,xl}/{regular,medium,semibold}, heading/{display,h1,h2,h3}, code/sm) đều bind variable; 5 effect styles shadow/xs..xl"
      - "Figma: frame Icons id 2:2 chứa 53 component Icon/* (vd 2:3 Icon/plus, 16:73 Icon/banknote, 35:220 Icon/play)"
      - "finny_fe/src/globals.css: tokens hiện tại không prefix (--primary, --radius…), font Geist, class .dark"
      - "finny_fe/src/components/ui/*.module.css dùng var(--primary), var(--border), var(--radius)…"
      - "finny_fe/package.json: @fontsource-variable/geist, @fontsource-variable/geist-mono; chưa có Inter/Roboto Mono"
      - "finny_fe/vite.config.ts + tsconfig.json: chỉ có alias @/* → src/*"
      - "finny_fe/eslint.config.mjs: chưa có no-restricted-imports cho ranh giới"
      - "finny_fe/vite.config.ts: config build app (client + SSR server), playground cần config riêng để không lẫn vào"
    gaps:
      - "Thêm @fontsource-variable/inter và @fontsource-variable/roboto-mono, bỏ Geist"
      - "Thêm alias @mindra-ui vào tsconfig.json và vite.config.ts"
      - "Thêm ESLint boundary rule và tsconfig riêng cho src/mindra-ui"
      - "Tạo playground src/mindra-ui/playground với Vite config riêng và script npm run ui:dev"
    last_verified: 2026-12-04
  notes: "Figma có vài chỗ chưa gọn nhưng không chặn: radius/base trùng radius/lg (6px); checkbox/radius ghi số 4 thay vì alias radius/md; */shadow trong collection Component là chuỗi ('xs', 'lg') → map sang --mindra-shadow-*."
  open_questions_for_po:
    - question: "App có cần nút chuyển Light/Dark cho người dùng không, hay tự theo cài đặt hệ điều hành?"
      why_it_matters: "Quyết định có phải làm UI chọn theme và lưu lựa chọn hay chỉ cần hỗ trợ data-theme."
      best_guess: "Story này chỉ hỗ trợ data-theme và tự theo prefers-color-scheme khi chưa đặt; chưa làm nút chuyển."
      answered: non-blocking
      answer: "2026-12-04: đồng ý theo best guess."
    - question: "Xem và kiểm thử component trên trình duyệt ở đâu (ban đầu đề xuất route /ui trong app)?"
      why_it_matters: "Thư viện không được lẫn vào router và bundle của app."
      best_guess: "Playground riêng trong src/mindra-ui/playground với Vite config riêng."
      answered: non-blocking
      answer: "2026-12-04: bỏ route /ui; dùng playground riêng src/mindra-ui/playground (npm run ui:dev), không thêm dependency, đi cùng thư viện."
    - question: "Breakpoint chuyển Mobile/Tablet/Desktop là 768px và 1280px có đúng ý thiết kế không? (Figma chỉ ghi container max-width 375/768/1280)"
      why_it_matters: "Quyết định media query cho biến Layout và các component responsive ở US-004, US-005."
      best_guess: "Mobile < 768px, Tablet 768–1279px, Desktop ≥ 1280px."
      answered: non-blocking
      answer: "2026-12-04: đồng ý theo best guess."
---

# US-001 Nền tảng thư viện Ocean

**Status:** done
**Lane:** normal

## Product Contract

Sau story này `finny_fe/src/mindra-ui/` tồn tại với tokens, typography, shadow, icons và base styles khớp Figma. Ranh giới
thư viện được lint giữ. App dùng theme Ocean thay cho theme Geist/xám hiện tại. Component cũ trong
`src/components/ui/` tạm thời vẫn còn nhưng đã chuyển sang biến `--mindra-*` (sẽ bị thay ở US-002).

Xem library contract ở [design-system/index.md](../index.md).

## Scope từ Figma

| Figma | Đích |
| --- | --- |
| Primitives (82) | `src/mindra-ui/styles/tokens/primitives.css` |
| Color (41, Light/Dark) | `src/mindra-ui/styles/tokens/color.css` (`:root` / `[data-theme='dark']` + `prefers-color-scheme`) |
| Dimension (42) | `src/mindra-ui/styles/tokens/dimension.css` (+ shadow) |
| Layout (13, 3 modes) | `src/mindra-ui/styles/tokens/layout.css` (media queries) |
| Component (49) | `src/mindra-ui/styles/tokens/component.css` |
| 20 text styles | `src/mindra-ui/styles/typography.css` |
| 5 effect styles | `--mindra-shadow-*` trong `dimension.css` |
| Icons (frame 2:2, 53 icons) | `src/mindra-ui/icons/<name>-icon.tsx` |

## Design Notes

- UI surfaces: toàn bộ trang hiện có (đổi theme), playground của thư viện.
- Đổi đơn vị: px → rem (chia 16). `radius/full` 9999 → `9999px`. Font weight giữ số.
- Icons: export SVG từ Figma, stroke `currentColor`; một base `<Icon>` dùng chung.
- Không có API, bảng hay domain rule nào thay đổi.

## Validation

| Layer       | Proof required | Status   |
| ----------- | -------------- | -------- |
| Unit        | Test đối chiếu số lượng và giá trị token với snapshot JSON xuất từ Figma; test icon render + aria-hidden | pass |
| Integration | Lint boundary (fixture vi phạm phải lỗi); type-check tsconfig riêng của src/mindra-ui; build app không chứa code playground | pass |
| E2E         | Browser: các trang hiện có hiển thị Inter + màu Ocean; playground hiển thị đủ các mục; đổi data-theme thì màu đổi | pass |
| Platform    | Resize 375 / 768 / 1280: biến Layout đổi | pass |
| Release     | Build production thành công | pass |

## Harness Delta

- Backlog: chạy local cần backend ở cổng 4000 nhưng `finny_be/.env` đặt `PORT=3000` (trùng frontend); máy không có pnpm — phải dùng `npx` với binary local.

## Evidence

- Release 2026-12-04: 25/25 TC PASS (H01–H15, E01–E05, R01–R05) — [TC-001-ocean-foundations.md](TC-001-ocean-foundations.md)
- Quality gate: lint, prettier, type-check, ui:type-check, i18n:check, test:ci (125 tests), build — xanh
- Review độc lập: PASS round 1 (0 critical, 9 minor; M1, M3, M5, M6 đã sửa, M2, M7 ghi trong README)
- Ảnh chụp: [artifacts/](artifacts/) (các trang app ở Light, app theo OS Dark, playground Dark, mục Icons)

## Open questions for PO

1. **(non-blocking) App có cần nút chuyển Light/Dark cho người dùng không, hay tự theo cài đặt hệ điều hành?**
   Why it matters: Quyết định có phải làm UI chọn theme và lưu lựa chọn hay chỉ cần hỗ trợ data-theme.
   Best guess: Story này chỉ hỗ trợ data-theme và tự theo prefers-color-scheme khi chưa đặt; chưa làm nút chuyển.
   **Answer (2026-12-04):** đồng ý theo best guess.
2. **(non-blocking) Xem và kiểm thử component trên trình duyệt ở đâu?**
   Why it matters: Thư viện không được lẫn vào router và bundle của app.
   Best guess: Playground riêng trong src/mindra-ui/playground với Vite config riêng.
   **Answer (2026-12-04):** bỏ route /ui; dùng playground riêng `src/mindra-ui/playground` (`npm run ui:dev`), không thêm dependency, đi cùng thư viện.
3. **(non-blocking) Breakpoint Mobile/Tablet/Desktop là 768px và 1280px có đúng ý thiết kế không?**
   Why it matters: Quyết định media query cho biến Layout và các component responsive ở US-004, US-005.
   Best guess: Mobile < 768px, Tablet 768–1279px, Desktop ≥ 1280px.
   **Answer (2026-12-04):** đồng ý theo best guess.

Last synced: 2026-12-04
