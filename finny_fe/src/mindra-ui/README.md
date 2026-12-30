# mindra-ui

Internal UI library built from the Figma design system **[DS] Kế toán — Ocean**
(fileKey `7PUbmoUj7hNky7AcbRKt8d`): tokens, typography, shadows, icons, components and app shell blocks.

The folder is self-contained: copy `src/mindra-ui/` into another React project and it works as is.

## Contents

```
mindra-ui/
├── index.ts        public entry (import from '@mindra-ui')
├── figma/          snapshot of the Figma file: the source every generated file is built from
├── scripts/        generators (Node ≥ 24 runs the .ts files directly)
├── styles/         index.css (entry), tokens/*.css and typography.css (generated), base.css
├── icons/          icon.tsx (base) + one generated file per Figma icon
├── components/     Button (+ buttonVariants), IconButton (+ tooltip), SplitButton (+ menu), Input,
│                   NumberInput, DecimalInput, DateInput (+ Calendar), Calendar, Lookup (align start / end), Select,
│                   MultiSelect, Field (vertical / horizontal), Checkbox, Switch, Badge, Card, Tabs (block / line),
│                   Tooltip, Dialog, Callout, Skeleton, Menu (+ MenuItem, MenuGroup, MenuSeparator,
│                   MenuHeader), Popover (+ PopoverPanel), PageSizeSelect,
│                   DataGrid (cells, sort header cell, actions cell, editable cells, tree cell, row selection, totals),
│                   GridToolbar, Pagination, GridPagination, RecordCard
├── blocks/         app shell: Sidebar (+ SidebarItem, panel button, SidebarDrawer), AppHeader (+ entity menu, data year,
│                   search, account menu, notifications), KpiTile, FormFooter — router-agnostic (linkComponent)
├── hooks/          useControllableState; useMediaQuery (+ BREAKPOINT_QUERIES); popups: usePopup, useAnchoredPosition, useDismiss
├── utils/          cn, vi-VN number and date format, accent-insensitive search, getPopupPosition
├── testing/        test helpers only (reads CSS sources in tests; may use node:*), never exported
└── playground/     dev-only page listing every token and icon (its own Vite app)
```

## Use it in a project

1. Copy `src/mindra-ui/`.
2. Add the aliases. Keep `@mindra-ui` before any `@` alias:
   - `tsconfig.json` → `paths`: `"@mindra-ui": ["./src/mindra-ui/index.ts"]`, `"@mindra-ui/*": ["./src/mindra-ui/*"]`, and `"allowImportingTsExtensions": true`
   - `vite.config.ts` / `vitest.config.ts` → `resolve.alias['@mindra-ui']`
3. Load the fonts and the stylesheet once, at the app entry:
   ```ts
   import '@fontsource-variable/inter';
   import '@fontsource-variable/roboto-mono';
   import '@mindra-ui/styles/index.css';
   ```
4. Copy the `ui:*` scripts from this project's `package.json`:
   `ui:dev`, `ui:tokens`, `ui:icons`, `ui:type-check`.

Runtime dependencies: `react`, `react-dom`. The playground also needs `vite`, `@vitejs/plugin-react` and the two
`@fontsource-variable` packages.

## Tokens

Every Figma variable becomes a CSS variable named after its path, prefixed with `--mindra-`:

| Figma                          | CSS                                                     |
| ------------------------------ | ------------------------------------------------------- |
| `color/brand/700` (Primitives) | `--mindra-color-brand-700`                              |
| `primary` (Color)              | `--mindra-primary` → `var(--mindra-color-brand-700)`    |
| `space/1-5` (Dimension)        | `--mindra-space-1-5: 0.375rem`                          |
| `heading/h1-size` (Layout)     | `--mindra-heading-h1-size`, changes at 768px and 1280px |
| `button/height-md` (Component) | `--mindra-button-height-md`                             |
| text style `text/sm/medium`    | class `.mindra-text-sm-medium`                          |
| effect style `shadow/lg`       | `--mindra-shadow-lg`                                    |

- Sizes are in rem (px / 16); border widths and `radius/full` stay in px; font weights are unitless.
- Components use semantic, dimension and component tokens, never primitives or raw values.
- Theme: Light by default, Dark with `data-theme="dark"` on any element (or the OS setting when no
  `data-theme` is set). `data-theme="light"` forces Light.

## Sync with Figma

1. Export the Figma data again into `figma/variables.json`, `figma/styles.json` and `figma/icons.json`, in the same shape.
2. Run `pnpm ui:tokens` and `pnpm ui:icons`.
3. Run the tests: they fail if a generated file was edited by hand or not regenerated.

Never edit `styles/tokens/*`, `styles/typography.css` or the generated icon files by hand.

## Menus and popovers

`Menu` (WAI-ARIA menu button) and `Popover` (non-modal dialog) take one `trigger` element and add the ARIA and
handlers to it; the trigger's own handlers still run.

```tsx
<Menu align="end" trigger={<Button variant="outline">Hành động</Button>}>
  <MenuItem icon={<PencilIcon />} onSelect={edit}>
    Sửa
  </MenuItem>
  <MenuGroup label="Cột hiển thị">
    <MenuItem checked={isShown} onSelect={toggle} type="checkbox">
      Diễn giải
    </MenuItem>
  </MenuGroup>
  <MenuSeparator />
  <MenuItem onSelect={remove} variant="destructive">
    Xoá
  </MenuItem>
</Menu>
```

- Popups are `position: fixed` next to their anchor (`side` bottom / top, `align` start / end), flip when there
  is no room, stay inside the viewport and follow scrolling, so no scrolling container or grid cell clips them.
  When their size changes while open (a count that arrives in a menu item), they line up with the anchor again
  along the row and keep their side and top.
- Escape or a press outside closes them; Escape gives the focus back to the trigger and does not close a
  `Dialog` around them.
- Popups nest (a `DateInput` calendar, a `Select` or a `Menu` inside a `Popover`): Escape closes only the
  popup opened last, the innermost one, and the next Escape the one under it.
- The gap to the trigger is 4px; set `--popup-gap` in a class passed as `className` to change it (App Header
  popups use 8px).
- Single-choice lists use `type="radio"` items, on/off lists `type="checkbox"`.

## Select

`Select` is written like a native `<select>` and opens its own list (WAI-ARIA select-only combobox, Figma
"Menu / Số dòng" look) instead of the browser one.

```tsx
<FieldLabel htmlFor="status">Trạng thái</FieldLabel>
<Select id="status" {...register('status')}>
  <SelectOption value="draft">Chưa ghi sổ</SelectOption>
  <SelectOption disabled value="locked">Đã khoá</SelectOption>
</Select>
```

- `name`, `value` / `defaultValue`, `onChange`, `onBlur` and `ref` reach a hidden native `<select>`, so form
  submit, form reset and react-hook-form `register` (including `setValue` / `reset`) keep working.
- `id`, `disabled`, `aria-invalid`, `aria-label`, `aria-labelledby` and `aria-describedby` go to the field.
- Other props stay on the hidden `<select>`: `onFocus`, `onKeyDown`, `onClick` never run there and `required`
  would point the browser bubble at an invisible element, so validate with the form rules (zod) instead.
- The field shows the option the form sends, like a native select: empty when code sets a value no option has
  (e.g. a react-hook-form default of `''`), the first enabled option after the options change or with a
  controlled `value` that matches none.
- The field is as wide as its longest option; the list is at least as wide as the field and scrolls after about
  8 options.
- Keyboard: Enter, Space, Arrow Up / Down or Alt+Arrow Down open at the selected option; arrows, Home / End and
  typing a letter move; Enter or Space picks; Escape or Tab close without a change.
- `shouldOpenOnMount` shows the list as soon as the field appears: the editor of a grid cell
  (`GridCustomEditCell`), so one click on the cell is enough. Name it with `aria-label`.

`MultiSelect` takes several choices from the same `SelectOption` children. It is controlled: `value` is the list
of the values chosen and `onValueChange` is told the next one, always in the order of the options.

```tsx
<MultiSelect id="groups" onValueChange={setGroups} placeholder="Chọn nhóm" value={groups}>
  <SelectOption value="vt">VT Vật tư</SelectOption>
  <SelectOption value="dv">DV Dịch vụ</SelectOption>
</MultiSelect>
```

- The list stays open: Enter, Space or a press adds the option or takes it out; Escape, Tab, Alt+Arrow Up or a
  press outside close it.
- The field is as wide as its container and names every option chosen, on as many lines as that takes; the
  other props and `ref` go to the field, a `<button>`: with react-hook-form use a `Controller`.
- `summary` is what the field says in place of those names, e.g. `12/2026 – 02/2027` for three months.
- A value no option has is not shown and the next choice drops it: keep an option for what must stay.

## Dates

Days are ISO strings (`YYYY-MM-DD`) everywhere; the calendar arithmetic runs in UTC so no time zone shifts a day,
and "today" is the user's local day (`getTodayIso()`).

- `DateInput`: typed as dd/mm/yyyy, reported as ISO through `onValueChange`; a text that is no real day is
  reported as typed, `null` only means empty. Read the box with `readIsoDate` before comparing, computing or sending,
  and refuse the text with the form's rules. The calendar button or Alt+Arrow Down
  opens the `Calendar` under the field; picking a day fills the field and gives it the focus back. `min` / `max`
  only lock days in the calendar: validate typed dates with the form's rules. `calendarLabels` overrides the
  calendar texts.
- `DateRange`, `DayFilterField`: date boxes that filter as they are typed in. They hand over real days or `null` only;
  `invalidText` is the sentence under a box left with a text that is no day.
- `Calendar`: `value`, `onValueChange`, `min`, `max`, `today`, `autoFocus`. Weeks start on Monday; texts are
  Vietnamese by default (`T2` … `CN`, "Tháng 12, 2026", day names read as "Thứ Ba, 15 tháng 12, 2026") and can be
  replaced with `weekdayLabels`, `formatMonthTitle`, `formatDayLabel`, `previousMonthLabel`, `nextMonthLabel`.

## Icons

Icons are decorative by default (`aria-hidden="true"`). When an icon carries meaning on its own, pass
`aria-hidden={false}` together with `role="img"` and an `aria-label`; an icon-only button labels the button instead.

## Playground

`pnpm ui:dev` → http://localhost:3100. It is a separate Vite app: no route of the host app, not in its build.

## Boundary

ESLint (`eslint.config.mjs`, `project/mindra-ui-*` blocks) enforces:

- Inside `mindra-ui`: relative imports of its own files only, plus `react` / `react-dom`. Tests may use the test
  tooling, scripts `node:*`, the playground its fonts and Vite.
- In the app: only `@mindra-ui` and `@mindra-ui/styles/*`.

Known gap: `no-restricted-imports` does not see dynamic `import('…')`; do not use dynamic imports of packages
inside the library.

`pnpm ui:type-check` checks the library alone, with no knowledge of the app's `@/` alias.
