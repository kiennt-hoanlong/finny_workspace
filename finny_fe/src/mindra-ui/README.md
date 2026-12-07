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
├── components/     Button (+ buttonVariants), IconButton, SplitButton, Input, NumberInput, DateInput,
│                   Lookup, Select, Field (vertical / horizontal), Checkbox, Switch, Badge, Card,
│                   Tabs (block / line), Tooltip, Dialog, Callout, Skeleton,
│                   DataGrid (cells, editable cells, tree cell, row selection, totals),
│                   GridToolbar, Pagination, RecordCard
├── blocks/         app shell: Sidebar (+ SidebarItem, SidebarDrawer), AppHeader (+ entity, data year,
│                   search, avatar), KpiTile, FormFooter — router-agnostic (linkComponent)
├── hooks/          useControllableState
├── utils/          cn, vi-VN number and date format, accent-insensitive search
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
2. Run `npm run ui:tokens` and `npm run ui:icons`.
3. Run the tests: they fail if a generated file was edited by hand or not regenerated.

Never edit `styles/tokens/*`, `styles/typography.css` or the generated icon files by hand.

## Icons

Icons are decorative by default (`aria-hidden="true"`). When an icon carries meaning on its own, pass
`aria-hidden={false}` together with `role="img"` and an `aria-label`; an icon-only button labels the button instead.

## Playground

`npm run ui:dev` → http://localhost:3100. It is a separate Vite app: no route of the host app, not in its build.

## Boundary

ESLint (`eslint.config.mjs`, `project/mindra-ui-*` blocks) enforces:

- Inside `mindra-ui`: relative imports of its own files only, plus `react` / `react-dom`. Tests may use the test
  tooling, scripts `node:*`, the playground its fonts and Vite.
- In the app: only `@mindra-ui` and `@mindra-ui/styles/*`.

Known gap: `no-restricted-imports` does not see dynamic `import('…')`; do not use dynamic imports of packages
inside the library.

`npm run ui:type-check` checks the library alone, with no knowledge of the app's `@/` alias.
