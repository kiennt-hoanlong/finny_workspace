Last run: 2026-12-04
Last synced: 2026-12-04

<!-- Mode: Mixed — Browser (app + playground của thư viện) và Integration (lệnh npm: test, lint, type-check, build) -->

Giá trị tham chiếu lấy từ Figma "[DS] Kế toán — Ocean" (fileKey `7PUbmoUj7hNky7AcbRKt8d`). Chạy app bằng `npm run dev`
(http://localhost:3000), chạy playground bằng `npm run ui:dev`, tất cả trong `finny_fe/`.

## HAPPY

### TC-001-ocean-foundations-H01
- type: happy_path
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Mở http://localhost:3000/login.
2. Đọc font của body và màu nền của nút đăng nhập (DevTools → Computed).

**Expected result:** font-family bắt đầu bằng `Inter`; nền nút đăng nhập là `rgb(15, 99, 150)` (`#0f6396` = brand/700).

---

### TC-001-ocean-foundations-H02
- type: happy_path
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Đăng nhập, lần lượt mở home, products, product detail, new product, một URL không tồn tại (not found).
2. Chụp screenshot từng trang.

**Expected result:** Mọi trang hiển thị font Inter và màu Ocean, không vỡ layout, không có chữ hay viền mất màu (biến CSS không xác định). Console không có lỗi.

---

### TC-001-ocean-foundations-H03
- type: happy_path
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Chạy `npm run ui:tokens` (sinh lại CSS tokens từ snapshot Figma).
2. So checksum các file trong `src/mindra-ui/styles` trước và sau bước 1 (hoặc `git status src/mindra-ui/styles` khi các file đã được commit).
3. Chạy `npm run test:ci -- src/mindra-ui`.

**Expected result:** Không có file CSS nào thay đổi sau khi sinh lại (CSS đã đồng bộ với snapshot). Test tokens pass, xác nhận đủ số biến: Primitives 82, Color 41, Dimension 42, Layout 13, Component 49.

---

### TC-001-ocean-foundations-H04
- type: happy_path
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Chạy `npm run ui:dev`, mở playground.
2. Xem mục Primitives.

**Expected result:** Hiển thị đủ 82 màu primitive kèm tên và mã hex, nhóm theo brand / neutral / red / green / amber / blue / chart / white-black; vd `color/brand/700` = `#0f6396`, `color/red/600` = `#e7000b`.

---

### TC-001-ocean-foundations-H05
- type: happy_path
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Trong playground, xem mục Semantic colors.

**Expected result:** Hiển thị 41 màu semantic ở hai cột Light và Dark đặt cạnh nhau; vd `primary` Light `#0f6396` / Dark `#73bbf2`, `background` Light `#ffffff` / Dark `#0a0a0a`, `border` Dark `#ffffff1a`.

---

### TC-001-ocean-foundations-H06
- type: happy_path
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Trong playground, xem mục Spacing, Radius, Border width.

**Expected result:** Spacing đủ 15 bước (0, 0-5, 1, 1-5, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 24) với kích thước đúng (vd `space/4` = 16px); Radius sm 2 / md 4 / lg 6 / xl 10 / full / base; Border width 0 / 1 / 1-5 / 2.

---

### TC-001-ocean-foundations-H07
- type: happy_path
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Trong playground, xem mục Typography ở độ rộng ≥ 1280px.
2. Đọc computed style của mẫu `text/sm/medium`, `heading/h1`, `code/sm`.

**Expected result:** Hiển thị đủ 20 mẫu chữ có tên class. `text/sm/medium`: Inter 13px / line-height 18px / weight 500. `heading/h1` ở Desktop: 48px / 52px / weight 700. `code/sm`: Roboto Mono 13px / 18px.

---

### TC-001-ocean-foundations-H08
- type: happy_path
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Trong playground, xem mục Shadows.

**Expected result:** Hiển thị 5 thẻ shadow xs, sm, md, lg, xl; computed `box-shadow` của `lg` là `0 10px 15px -3px #0000001a, 0 4px 6px -4px #0000001a` (dạng rgba tương đương).

---

### TC-001-ocean-foundations-H09
- type: happy_path
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Trong playground, xem mục Icons.
2. So screenshot mục Icons với frame Icons (node `2:2`) trong Figma.

**Expected result:** Hiển thị đủ 53 icon kèm tên component (vd `PlusIcon`, `ChevronDownIcon`, `BanknoteIcon`, `PlayIcon`); hình dạng từng icon khớp Figma.

---

### TC-001-ocean-foundations-H10
- type: happy_path
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Trong playground, bấm nút chuyển theme sang Dark.
2. Kiểm tra thuộc tính `data-theme` của thẻ `html` và màu nền trang.
3. Bấm chuyển lại Light.

**Expected result:** Bước 1: `html[data-theme="dark"]`, nền trang `#0a0a0a`, chữ `#fafafa`. Bước 3: `data-theme="light"`, nền `#ffffff`, chữ `#0a0a0a`.

---

### TC-001-ocean-foundations-H11
- type: happy_path
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Mở playground ở độ rộng 375px, đọc giá trị `--mindra-container-padding`, `--mindra-grid-columns`, `--mindra-heading-h1-size` trên `html`.
2. Đổi độ rộng sang 1024px, đọc lại.
3. Đổi độ rộng sang 1440px, đọc lại.

**Expected result:** 375px (Mobile): 16px / 4 / 30px. 1024px (Tablet): 24px / 8 / 36px. 1440px (Desktop): 32px / 12 / 48px (giá trị rem quy đổi tương đương).

---

### TC-001-ocean-foundations-H12
- type: happy_path
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Chạy `npm run ui:type-check`.

**Expected result:** Exit code 0. Lệnh chỉ dùng `src/mindra-ui/tsconfig.json` (không có alias `@/`).

---

### TC-001-ocean-foundations-H13
- type: happy_path
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Chạy `npm run lint` và `npm run type-check`.

**Expected result:** Cả hai exit code 0, không warning. App import thư viện qua `@mindra-ui` và `@mindra-ui/styles/index.css` không bị báo lỗi.

---

### TC-001-ocean-foundations-H14
- type: happy_path
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Chạy `npm run build`.
2. Tìm trong `dist/` chuỗi đánh dấu riêng của playground (tiêu đề playground) và các file của `src/mindra-ui/playground`.

**Expected result:** Build thành công. `dist/` không chứa code hay HTML của playground. App không có route nào trả về playground.

---

### TC-001-ocean-foundations-H15
- type: happy_path
- test-result: PASS
- test-result-note: "Thêm ở Release (2026-12-04) cho tiêu chí chữ mặc định. Đo trên /products: Inter Variable 14px / 20px / 400."

**Steps:**
1. Mở một trang bất kỳ của app (vd http://localhost:3000/products).
2. Đọc computed style của `body`.

**Expected result:** Chữ mặc định là `text/base/regular`: font Inter, cỡ 14px, line-height 20px, weight 400.

---

## EDGE

### TC-001-ocean-foundations-E01
- type: edge_case
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Mở một trang của app với trình duyệt giả lập `prefers-color-scheme: dark`, thẻ `html` không có `data-theme` (`/login` khi chưa đăng nhập; khi đã đăng nhập `/login` chuyển hướng, dùng `/products`).
2. Đặt `data-theme="light"` trên `html` (DevTools), vẫn giữ giả lập dark.

**Expected result:** Bước 1: trang dùng màu Dark (nền `#0a0a0a`, primary `#73bbf2`). Bước 2: trang về màu Light (nền `#ffffff`, primary `#0f6396`).

---

### TC-001-ocean-foundations-E02
- type: edge_case
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Trong playground, lần lượt đặt độ rộng 767px, 768px, 1279px, 1280px và đọc `--mindra-container-max-width`.

**Expected result:** 767px → 375px (Mobile); 768px → 768px (Tablet); 1279px → 768px (Tablet); 1280px → 1280px (Desktop).

---

### TC-001-ocean-foundations-E03
- type: edge_case
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Trong playground (mục Icons), xem mẫu icon đặt trong chữ màu destructive và mẫu icon có `size={24}`.
2. Kiểm tra thuộc tính của thẻ `svg`.

**Expected result:** Icon trong chữ destructive có nét màu `#e7000b` (theo currentColor). Icon size 24 rộng và cao 24px. Mọi icon có `aria-hidden="true"`.

---

### TC-001-ocean-foundations-E04
- type: edge_case
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Trong playground (Light), dùng DevTools đổi `--mindra-color-brand-700` trên `html` thành `#ff0000`.
2. Xem mẫu màu `primary` trong mục Semantic colors.

**Expected result:** Mẫu `primary` (Light) chuyển sang đỏ, chứng minh semantic là alias trỏ tới primitive, không chép mã màu.

---

### TC-001-ocean-foundations-E05
- type: edge_case
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Tìm trong `src/` các biến CSS cũ không prefix (`var(--primary`, `var(--background`, `var(--radius`, `var(--font-sans`…) và chữ `Geist`.
2. Kiểm tra `package.json`.

**Expected result:** Không còn kết quả nào trong `src/`. `package.json` không còn `@fontsource-variable/geist*`, có `@fontsource-variable/inter` và `@fontsource-variable/roboto-mono`.

---

## ERROR

### TC-001-ocean-foundations-R01
- type: error_case
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Tạo tạm file `src/mindra-ui/tmp-violation.ts` chứa `import { cn } from '@/lib/utils';`.
2. Chạy `npx eslint src/mindra-ui/tmp-violation.ts`, sau đó xoá file.

**Expected result:** ESLint báo lỗi ranh giới thư viện (không được import từ ngoài `src/mindra-ui`), exit code ≠ 0.

---

### TC-001-ocean-foundations-R02
- type: error_case
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Tạo tạm file `src/mindra-ui/tmp-violation.ts` chứa `import { create } from 'zustand';`.
2. Chạy `npx eslint src/mindra-ui/tmp-violation.ts`, sau đó xoá file.

**Expected result:** ESLint báo lỗi chỉ được import `react` / `react-dom`, exit code ≠ 0.

---

### TC-001-ocean-foundations-R03
- type: error_case
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Tạo tạm file `src/mindra-ui/icons/tmp-violation.ts` chứa `import { cn } from '../../lib/utils';`.
2. Chạy `npx eslint src/mindra-ui/icons/tmp-violation.ts`, sau đó xoá file.

**Expected result:** ESLint báo lỗi vì import tương đối đi ra ngoài `src/mindra-ui`, exit code ≠ 0.

---

### TC-001-ocean-foundations-R04
- type: error_case
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Tạo tạm file `src/pages/tmp-violation.ts` chứa `import { PlusIcon } from '@mindra-ui/icons/plus-icon';` và một dòng `import { PlusIcon as P2 } from '@/mindra-ui';`.
2. Chạy `npx eslint src/pages/tmp-violation.ts`, sau đó xoá file.

**Expected result:** ESLint báo lỗi ở cả hai dòng (phải import qua `@mindra-ui`), exit code ≠ 0.

---

### TC-001-ocean-foundations-R05
- type: error_case
- test-result: PASS
- test-result-note: ""

**Steps:**
1. Tạo tạm file `src/mindra-ui/tmp-violation.ts` chứa `export { cn } from '@/lib/utils';`.
2. Chạy `npm run ui:type-check`, sau đó xoá file.

**Expected result:** Type-check thất bại với lỗi không tìm thấy module `@/lib/utils`, chứng minh `src/mindra-ui` được kiểm tra độc lập với alias của app.
