# Plan: Nền tảng thư viện Ocean — tokens, typography, icons và chuyển app sang theme Ocean

## Goal

Tạo `finny_fe/src/mindra-ui/` với tokens, typography, shadow, icons, base styles và playground khớp Figma; ranh giới thư viện
được lint giữ. App bỏ theme Geist/xám, dùng theme Ocean.

## Scope

In scope:
- Snapshot dữ liệu Figma (variables, text styles, effect styles, SVG icons) commit trong `src/mindra-ui/figma/`
- Script sinh CSS tokens, typography và component icon từ snapshot
- `src/mindra-ui/styles/` (tokens, typography, base, index.css), `src/mindra-ui/icons/`, `src/mindra-ui/index.ts`, `src/mindra-ui/README.md`
- Alias `@mindra-ui`, tsconfig riêng của thư viện, ESLint boundary rule
- Playground `src/mindra-ui/playground/` (Vite config riêng, `npm run ui:dev`)
- Font Inter + Roboto Mono thay Geist; chuyển 8 file CSS đang dùng biến cũ sang `--mindra-*`; xoá `src/globals.css`

Out of scope:
- Component mới (US-002 trở đi); `src/components/ui/` chỉ đổi tên biến, không đổi API
- Nút chuyển theme trong app (chỉ có trong playground)
- Đồng bộ tự động với Figma qua REST API

## Implementation Tasks

- [ ] **Task 0 — Snapshot Figma** (nền cho AC 1, 2, 5, 6, 7)
  - Approach: dùng Figma MCP (`use_figma`) xuất:
    - 5 collection: tên, modes, mọi variable với giá trị theo mode, alias ghi theo **tên** variable đích.
    - 20 text styles: tên, font, và tên variable được bind cho fontSize / lineHeight / fontWeight / fontFamily.
    - 5 effect styles: các lớp shadow.
    - 53 icon: SVG (`exportAsync SVG_STRING`).
  - Ghi ra `src/mindra-ui/figma/variables.json`, `src/mindra-ui/figma/styles.json`, `src/mindra-ui/figma/icons.json`. Đây là nguồn sự thật để sinh code, và có thể sync lại khi Figma đổi.
  - Files: `src/mindra-ui/figma/*.json`

- [ ] **AC1 + AC2 — CSS variables `--mindra-*` đủ 5 collection, semantic là alias**
  - Approach: `src/mindra-ui/scripts/generate-tokens.mjs` (Node thuần, không dependency) đọc `variables.json` và sinh các file sau. Hàm sinh tách thành module thuần để test gọi được.
    - `primitives.css`: màu hex.
    - `color.css`: semantic = `var(--mindra-<primitive>)`.
    - `dimension.css`: px → rem (chia 16); `border-width/*` và `radius/full` giữ px; font family thêm fallback, vd `'Inter Variable', 'Inter', system-ui, sans-serif`.
    - `layout.css`.
    - `component.css`: alias → `var()`, `*/shadow` dạng chuỗi → `var(--mindra-shadow-<x>)`.
  - Tên biến: `/` → `-`, prefix `--mindra-`, giữ nguyên số (`space/1-5` → `--mindra-space-1-5`); semantic không có nhóm (`primary` → `--mindra-primary`).
  - Thêm npm script `ui:tokens`. Mỗi file sinh ra có comment header "generated — do not edit".
  - Test: TC-H03, TC-H04, TC-H05, TC-H06, TC-E04
  - Files: `src/mindra-ui/scripts/generate-tokens.mjs`, `src/mindra-ui/scripts/token-builders.mjs`, `src/mindra-ui/styles/tokens/{primitives,color,dimension,layout,component}.css`, `src/mindra-ui/figma/tokens.test.ts`, `package.json`

- [ ] **AC3 — Light/Dark theo `data-theme` và `prefers-color-scheme`**
  - Approach: `color.css` sinh 3 khối:
    - `:root, [data-theme='light']` → Light
    - `[data-theme='dark']` → Dark
    - `@media (prefers-color-scheme: dark) { :root:not([data-theme='light']) {…} }` → Dark
  - Dùng selector thuộc tính (không gắn với `html`) để một vùng con của playground có thể đặt theme riêng, phục vụ hiển thị Light/Dark cạnh nhau.
  - Test: TC-H05, TC-H10, TC-E01
  - Files: `src/mindra-ui/scripts/token-builders.mjs`, `src/mindra-ui/styles/tokens/color.css`

- [ ] **AC4 — Biến Layout theo breakpoint 768 / 1280**
  - Approach: `layout.css` sinh `:root` (Mobile), `@media (min-width: 768px)` (Tablet), `@media (min-width: 1280px)` (Desktop). `grid/columns` không có đơn vị.
  - Test: TC-H11, TC-E02
  - Files: `src/mindra-ui/styles/tokens/layout.css`

- [ ] **AC5 — 20 class typography**
  - Approach: generator sinh `typography.css` từ `styles.json`. Class = `mindra-` + tên style với `/` → `-` (`text/sm/medium` → `.mindra-text-sm-medium`, `heading/h1` → `.mindra-heading-h1`, `code/sm` → `.mindra-code-sm`). Thuộc tính dùng `var()` của đúng variable Figma đã bind; heading dùng biến Layout `--mindra-heading-*-size` / `-line-height` nên tự đổi theo màn hình.
  - Test: TC-H07
  - Files: `src/mindra-ui/styles/typography.css`, `src/mindra-ui/scripts/token-builders.mjs`

- [ ] **AC6 — 5 biến shadow**
  - Approach: generator sinh `--mindra-shadow-xs..xl` vào `dimension.css` từ effect styles: mỗi lớp thành `x y blur spread color`, nhiều lớp nối bằng dấu phẩy.
  - Test: TC-H08
  - Files: `src/mindra-ui/styles/tokens/dimension.css`

- [ ] **AC7 — 53 icon import từ `@mindra-ui`**
  - Approach: `src/mindra-ui/scripts/generate-icons.mjs` đọc `icons.json` và sinh mỗi icon một file.
    - File `src/mindra-ui/icons/<name>-icon.tsx`, component `<Pascal>Icon` (`Icon/chevron-down` → `ChevronDownIcon`).
    - Mỗi icon bọc base `src/mindra-ui/icons/icon.tsx`: `aria-hidden` mặc định, `stroke="currentColor"`, prop `size` (mặc định theo kích thước Figma).
    - Sinh `src/mindra-ui/icons/index.ts`. Thêm npm script `ui:icons`.
  - Test: TC-H09, TC-E03; unit test render đủ 53 icon, `aria-hidden`, `size`
  - Files: `src/mindra-ui/scripts/generate-icons.mjs`, `src/mindra-ui/icons/*`, `src/mindra-ui/icons/icons.test.tsx`

- [ ] **AC8 — App dùng Inter + màu Ocean, bỏ Geist và biến cũ**
  - Approach:
    - Cài `@fontsource-variable/inter` và `@fontsource-variable/roboto-mono`, gỡ Geist.
    - `src/mindra-ui/styles/base.css` nhận phần reset và focus ring từ `globals.css`, đổi sang `--mindra-*`.
    - `src/mindra-ui/styles/index.css` import tokens → typography → base.
    - `main.tsx` import font và `@mindra-ui/styles/index.css`; xoá `src/globals.css`.
    - Đổi biến trong 8 file CSS: `src/components/common/site-header.module.css`, `src/components/ui/{badge,button,card,field,input,native-select,skeleton}.module.css`. Map: `--primary` → `--mindra-primary` (tương tự cho semantic); `--radius*` → `--mindra-radius-md` / `-lg` / `-xl`; `--font-sans` → `--mindra-font-family-sans`. `--card-spacing` là biến cục bộ, giữ nguyên.
  - Test: TC-H01, TC-H02, TC-E05
  - Files: `package.json`, `package-lock.json`, `src/main.tsx`, `src/globals.css` (xoá), `src/mindra-ui/styles/{base,index}.css`, 8 file CSS kể trên

- [ ] **AC9 + AC10 — Playground riêng, tách khỏi app**
  - Approach:
    - Tạo `src/mindra-ui/playground/` gồm `index.html`, `main.tsx`, `playground.tsx` và các section `primitives`, `semantic` (2 cột `data-theme` light/dark), `scales` (spacing, radius, border-width), `typography`, `shadows`, `icons` (lưới 53 icon + mẫu currentColor/size).
    - Nút chuyển theme đặt `data-theme` trên `html`.
    - Có `vite.config.ts` riêng (root = folder playground, port 3100). Thêm npm script `ui:dev`.
    - Dữ liệu hiển thị lấy từ snapshot JSON để luôn đủ, không gõ tay.
    - App không import playground. `vite build` của app chỉ có entry `index.html` gốc, nên playground không vào bundle.
  - Test: TC-H04 → TC-H11, TC-H14, TC-E02 → TC-E04
  - Files: `src/mindra-ui/playground/**`, `package.json`

- [ ] **AC11 — ESLint boundary**
  - Approach: thêm 2 config block vào `eslint.config.mjs`:
    - `files: src/mindra-ui/**`:
      - `no-restricted-imports` cấm `@/*`, `@mindra-ui`, `@mindra-ui/*` và mọi package ngoài `react`, `react-dom` (pattern có phủ định).
      - `import-x/no-restricted-paths` cấm import tương đối đi ra ngoài `src/mindra-ui`.
      - Ngoại lệ: `*.test.*` được dùng devDependencies test; `scripts/` được dùng `node:*`; `playground/` được dùng `@fontsource-variable/*`, và `vite.config.ts` của nó được dùng `vite` / `@vitejs/plugin-react`.
    - `files: src/** trừ src/mindra-ui/**`: cấm `@mindra-ui/*` (trừ `@mindra-ui/styles/*`) và cấm `@/mindra-ui`, `@/mindra-ui/*`.
  - Thêm `src/mindra-ui/scripts/**/*.mjs` vào block `nodeScripts`.
  - Test tự động bằng ESLint Node API (`lintText` với các fixture vi phạm).
  - Test: TC-H13, TC-R01, TC-R02, TC-R03, TC-R04
  - Files: `eslint.config.mjs`, `scripts/eslint-boundary.test.ts`, `vitest.config.ts` (thêm `scripts/**/*.test.ts` vào include)

- [ ] **AC12 — `src/mindra-ui` type-check độc lập**
  - Approach:
    - `src/mindra-ui/tsconfig.json`: strict, `noUncheckedIndexedAccess`, `jsx: react-jsx`, `types: vite/client, vitest/globals, @testing-library/jest-dom/vitest`; không có `paths`.
    - Script `ui:type-check` = `tsc -p src/mindra-ui/tsconfig.json --noEmit`; thêm bước này vào `.github/workflows/fe-ci.yml` sau type-check.
    - Alias `@mindra-ui` (→ `src/mindra-ui/index.ts`) và `@mindra-ui/*` (→ `src/mindra-ui/*`) thêm vào `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`.
  - Test: TC-H12, TC-R05
  - Files: `src/mindra-ui/tsconfig.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `package.json`, `.github/workflows/fe-ci.yml`

- [ ] **Hoàn thiện thư viện**
  - Approach: `src/mindra-ui/index.ts` export icons. `src/mindra-ui/README.md` ghi:
    - Cách lắp vào dự án khác: copy folder, alias, import CSS, font, các npm script `ui:*`.
    - Quy tắc đặt tên token.
    - Cách sync lại từ Figma.
  - Files: `src/mindra-ui/index.ts`, `src/mindra-ui/README.md`

## Architecture Notes

> Cập nhật trong Work (2026-12-04):
> - Script sinh viết bằng **TypeScript** (`scripts/*.ts`), Node ≥ 24 chạy trực tiếp (type stripping), import tương đối có đuôi `.ts` (`allowImportingTsExtensions`; lint `import-x/extensions: always` riêng cho `scripts/`). Thay cho `.mjs` trong bản plan đầu.
> - Test token/icon nằm cạnh builder: `scripts/token-builders.test.ts`, `scripts/icon-builders.test.ts`. Test cấp app (`scripts/eslint-boundary.test.ts`, `scripts/mindra-ui-adoption.test.ts`) nằm ở `finny_fe/scripts/`.
> - Thêm `icons/icon-list.ts` (sinh tự động, không export ra public API) để playground và test duyệt đủ 53 icon, vì lint cấm namespace import.
> - Playground dùng `playground/playground-view.ts` (logic thuần, có unit test) đọc trực tiếp snapshot Figma; dùng lại `parseFigmaSnapshot`, `getCollection`, `toTypographyClass` từ `token-builders.ts`.
> - Bo góc của component cũ map sang token component (`--mindra-button-radius`, `--mindra-input-radius`, `--mindra-card-radius`).

- **Nguồn sự thật = snapshot Figma commit trong repo.** CSS và icon được sinh bằng script và cũng commit, nên app
  không cần chạy generator lúc build. Test so sánh output của generator với file đã commit để phát hiện ai sửa tay hoặc
  quên sinh lại.
- Generator viết bằng `.mjs` thuần (Node ≥ 24, không dependency) để đi cùng thư viện.
- Thư mục cuối story:

```
src/mindra-ui/
├── index.ts  README.md  tsconfig.json
├── figma/        variables.json, styles.json, icons.json
├── scripts/      generate-tokens.ts, token-builders.ts, generate-icons.ts, icon-builders.ts (+ tests)
├── styles/       index.css, base.css, typography.css, tokens/{primitives,color,dimension,layout,component}.css
├── icons/        icon.tsx, <name>-icon.tsx × 53, icon-list.ts, index.ts, icons.test.tsx
└── playground/   index.html, main.tsx, playground.tsx, playground-view.ts, sections/*, vite.config.ts
```

- Folder `figma/`, `scripts/` và `playground/` không export qua `index.ts` nên không vào bundle của app.
- Rủi ro: cú pháp phủ định của `no-restricted-imports` với import tương đối, và resolver của `import-x` với alias `@mindra-ui`. Test boundary bằng fixture sẽ xác nhận sớm; nếu pattern phủ định không đủ thì chuyển sang một rule nhỏ trong `eslint.config.mjs`.

## Proof Expected

- Unit:
  - `src/mindra-ui/figma/tokens.test.ts`: số lượng biến theo collection, giá trị mẫu, alias semantic, output generator = file đã commit, 20 class typography, 5 shadow.
  - `src/mindra-ui/icons/icons.test.tsx`: 53 icon render, `aria-hidden`, `size`, `currentColor`.
- Integration:
  - `scripts/eslint-boundary.test.ts` (fixture R01–R04).
  - `npm run ui:type-check`, `npm run lint`, `npm run type-check`, `npm run build` (kiểm tra dist không có playground).
- E2E: TC file ở Release phase. Chạy app và playground bằng `.claude/bin/pw`, kiểm tra computed style ở 375 / 768 / 1280 và với `prefers-color-scheme: dark`.
