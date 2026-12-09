# Design system — mindra-ui (Ocean)

Initiative: build thư viện UI nội bộ **mindra-ui** (design system Ocean) trong `finny_fe/src/mindra-ui/` từ Figma design system
**[DS] Kế toán — Ocean** (fileKey `7PUbmoUj7hNky7AcbRKt8d`, trang `Components` id `0:1`), thay hẳn bộ UI hiện tại
(`finny_fe/src/components/ui/`, font Geist, tokens trong `finny_fe/src/globals.css`).

Harness intake id: `1` (new_initiative, lane normal); `2` (change_request Ready for dev, US-006); `3` (change_request Select tự vẽ, gộp vào US-006).

## Stories

| Thứ tự | Story | Phạm vi | Phụ thuộc | Status |
| --- | --- | --- | --- | --- |
| 1 | [US-001-ocean-foundations](US-001-ocean-foundations/US-001-ocean-foundations.md) | Tokens (227 variables), typography, shadow, 53 icons, base styles, skeleton thư viện, ranh giới, playground, app chuyển sang theme Ocean — [TC](US-001-ocean-foundations/TC-001-ocean-foundations.md) (H15 / E5 / R5, 25/25 PASS), [plan](US-001-ocean-foundations/plan.md) | — | DONE |
| 2 | [US-002-ocean-core-components](US-002-ocean-core-components/US-002-ocean-core-components.md) | Button, Icon Button, Split Button, Input, Checkbox, Switch, Badge, Tooltip, Tabs, Tab Line, Card, Dialog, Field, Callout + chuyển toàn bộ app sang, xoá UI cũ | US-001 | implemented (menu của Split Button chuyển sang US-006, chưa /release) |
| 3 | [US-003-ocean-entry-inputs](US-003-ocean-entry-inputs/US-003-ocean-entry-inputs.md) | Number Input, Date Input, Lookup, Lookup Menu | US-001, US-002 (Field) | implemented (chưa /release) |
| 4 | [US-004-ocean-data-grid](US-004-ocean-data-grid/US-004-ocean-data-grid.md) | Grid Header Cell, Grid Cell (sửa ô cơ bản), Tree Cell, Grid Toolbar, Pagination, Record Card | US-001, US-002, US-003 (Lookup cell) | implemented (chưa /release) |
| 5 | [US-005-ocean-app-shell](US-005-ocean-app-shell/US-005-ocean-app-shell.md) | Sidebar, Sidebar Item, App Header, KPI Tile, Form Footer | US-001, US-002 | implemented (chưa /release) |
| 6 | [US-006-ocean-ready-for-dev](US-006-ocean-ready-for-dev/US-006-ocean-ready-for-dev.md) | Bản Ready for dev (Figma 119:765): token warning-strong; Hover/Pressed của Button, Icon Button (prop tooltip), Tabs, Tab Line; popup + Menu/Menu Item dùng chung; menu cho Split Button, ô Actions, Page Size Select, Lookup Align, App Header (Entity Switcher, Account Trigger, Notification Trigger + Popover Thông báo); Calendar + Date Input mở Calendar; Select tự vẽ (change request mục F) — [TC](US-006-ocean-ready-for-dev/TC-006-ocean-ready-for-dev.md) (H24 / E14 / R4, 42/42 PASS, release 2026-12-08), [plan](US-006-ocean-ready-for-dev/plan.md), [DEC-001](../../decisions/DEC-001-mindra-calendar-iso-days.md) | US-002…US-005 | DONE |

## Library contract (áp dụng cho mọi story)

Mục tiêu: copy nguyên folder `src/mindra-ui/` sang dự án React khác là dùng được ngay.

1. `src/mindra-ui/` không import gì từ ngoài folder (cấm `@/…`), bên trong chỉ dùng import tương đối.
2. Dependency runtime duy nhất: `react` / `react-dom`. Không i18n, router, store; mọi chữ hiển thị và link đều truyền qua props.
3. CSS variables có prefix `--mindra-`. Tên đổi 1:1 từ tên variable Figma: `/` thành `-`, giữ nguyên số (vd `color/brand/700` → `--mindra-color-brand-700`, `space/1-5` → `--mindra-space-1-5`, `button/height-md` → `--mindra-button-height-md`, semantic `primary` → `--mindra-primary`).
4. Styles dùng CSS Modules. Component chỉ dùng token semantic, dimension hoặc component, không dùng primitive và không ghi số cố định.
5. Public API duy nhất là `src/mindra-ui/index.ts`, app import bằng alias `@mindra-ui`. Ranh giới được giữ bằng ESLint.
6. Font: thư viện khai báo `--mindra-font-family-*` kèm font dự phòng. Việc load font (Inter, Roboto Mono) là của app.

```
src/mindra-ui/
├── index.ts
├── README.md
├── styles/          index.css, tokens/{primitives,color,dimension,layout,component}.css, typography.css, base.css
├── icons/           53 icons từ Figma
├── utils/  hooks/
├── components/      US-002, US-003, US-004
├── blocks/          US-005
└── playground/      xem và kiểm thử component: Vite config + index.html riêng, chạy npm run ui:dev; không phải route, không vào bundle của app
```
