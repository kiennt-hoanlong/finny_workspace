---
user_story:
  id: US-005-ocean-app-shell
  group: design-system
  title: "Khung ứng dụng Ocean: Sidebar, App Header, KPI Tile, Form Footer"
  goal: "Developer dựng khung ứng dụng kế toán (thanh bên, đầu trang, ô chỉ số, chân form chứng từ) đúng thiết kế mà không bị gắn với router hay i18n của một dự án cụ thể."
  actor: "Developer frontend; người dùng cuối thấy khung ứng dụng khi màn hình dùng nó"
  status: DRAFT
  acceptance_criteria:
    - "Sidebar Item có State Default/Active × Mode Expanded/Collapsed; Collapsed chỉ hiện icon và hiện tooltip tên mục khi rê chuột hoặc focus"
    - "Sidebar có Mode Expanded/Collapsed và các nhóm (Thêm nhanh, Hay dùng, Phân hệ) lấy từ props; mục đang mở hiển thị Active và có aria-current=page"
    - "Sidebar và các mục không import router: link được render qua prop (vd renderLink hoặc component link truyền vào), nên dùng được với react-router hay bất kỳ router nào"
    - "App Header có 3 size Desktop, Tablet, Mobile tự đổi theo breakpoint của US-001; có các vùng: menu ứng dụng, logo, chọn pháp nhân, năm dữ liệu, tìm kiếm, thông báo, trợ giúp, cài đặt, tài khoản — mỗi vùng nhận nội dung/callback qua props và ẩn được khi không truyền"
    - "Các nút chỉ có icon trong App Header có aria-label truyền qua props"
    - "KPI Tile có 3 tone Income, Expense, Balance với màu và icon trending tương ứng, hiển thị Label và Value"
    - "Form Footer có size Desktop và Mobile, nền tối theo Figma; nút Hủy bên trái; Cất và Cất và Thêm bên phải; text các nút và callback truyền qua props"
    - "Playground của thư viện có mục cho từng block, gồm một khung trang mẫu ghép App Header + Sidebar + KPI Tile + Form Footer, đổi được Expanded/Collapsed"
  steps:
    - "Developer truyền danh sách mục và hàm render link vào Sidebar"
    - "Developer truyền pháp nhân, năm, thông tin tài khoản vào App Header"
    - "Người dùng thu/mở Sidebar, thấy mục đang mở được tô sáng"
  feasibility:
    verdict: FEASIBLE
    notes: "Các block chỉ ghép từ component US-002 và tokens sidebar-* có sẵn; không cần dependency mới. Story này chỉ thêm block vào thư viện, chưa đổi layout của app."
    evidence:
      - "Figma: Sidebar Item 16:129 (State × Mode), Sidebar 16:289 (Mode; 'Thêm nhanh, Hay dùng, Phân hệ'; Tablet dùng Collapsed), App Header 16:387 (Size Desktop/Tablet/Mobile; danh sách vùng trong mô tả), KPI Tile 16:409 (Tone Income/Expense/Balance), Form Footer 16:462 (Size Desktop/Mobile; 'nền tối: Hủy bên trái; Cất, Cất và Thêm bên phải')"
      - "Figma Color: sidebar, sidebar-foreground, sidebar-primary, sidebar-accent, sidebar-border, sidebar-ring (collection 1:3)"
      - "finny_fe/src/pages/root-layout.tsx + src/components/common/site-header.tsx: layout hiện tại của app (không đổi trong story này)"
    gaps: []
    last_verified: 2026-12-04
  notes: "Phụ thuộc US-001 và US-002 (Button, Icon Button, Split Button, Tooltip, Input)."
  open_questions_for_po:
    - question: "App finny_fe có chuyển layout hiện tại (SiteHeader) sang App Header + Sidebar của Ocean không, và nếu có thì trong initiative này hay sau?"
      why_it_matters: "Nếu chuyển thì phải quyết định menu thật (các phân hệ nào), pháp nhân và năm dữ liệu lấy từ đâu — đều là nghiệp vụ chưa có trong app."
      best_guess: "Không chuyển trong initiative này; block chỉ có trong thư viện và playground. Chuyển layout là story riêng khi có nghiệp vụ."
      answered: non-blocking
      answer: "2026-12-04: đồng ý theo best guess."
    - question: "Trên Mobile, Sidebar hiện dạng gì (ngăn kéo trượt từ trái khi bấm menu)? Figma chỉ có Expanded (Desktop) và Collapsed (Tablet)."
      why_it_matters: "Thiếu thiết kế cho mobile thì không có cách mở menu điều hướng."
      best_guess: "Mobile: bấm icon menu trên App Header mở Sidebar Expanded dạng ngăn kéo có lớp phủ overlay."
      answered: non-blocking
      answer: "2026-12-04: đồng ý theo best guess."
---

# US-005 Khung ứng dụng Ocean

**Status:** planned
**Lane:** normal

## Product Contract

Thư viện có thư mục `src/mindra-ui/blocks/` chứa Sidebar, Sidebar Item, App Header, KPI Tile, Form Footer theo Figma. Các
block không phụ thuộc router hay i18n. Xem library contract ở [design-system/index.md](../index.md).

## Design Notes

- UI surfaces: playground của thư viện.
- Link được render qua prop; mọi text truyền vào; không fetch dữ liệu.

## Validation

| Layer       | Proof required | Status   |
| ----------- | -------------- | -------- |
| Unit        | Render từng size/mode/tone; aria-current, aria-label; renderLink được gọi | not run |
| Integration | Khung trang mẫu ghép các block | not run |
| E2E         | Browser: khung mẫu trong playground ở 375 / 768 / 1280 | not run |
| Platform    | Responsive Desktop/Tablet/Mobile | not run |
| Release     | Build production thành công | not run |

## Harness Delta

Chưa có.

## Evidence

Bổ sung sau khi validate.

## Open questions for PO

1. **(non-blocking) App có chuyển layout hiện tại sang App Header + Sidebar của Ocean không, và khi nào?**
   Why it matters: Nếu chuyển thì phải có menu thật, pháp nhân, năm dữ liệu — nghiệp vụ chưa có trong app.
   Best guess: Không chuyển trong initiative này; chuyển layout là story riêng.
   **Answer (2026-12-04):** đồng ý theo best guess.
2. **(non-blocking) Trên Mobile, Sidebar hiện dạng gì?**
   Why it matters: Thiếu thiết kế mobile thì không có cách mở menu điều hướng.
   Best guess: Bấm icon menu trên App Header mở Sidebar Expanded dạng ngăn kéo có overlay.
   **Answer (2026-12-04):** đồng ý theo best guess.
