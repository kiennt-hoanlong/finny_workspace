import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import { configs, plugins, rules } from 'eslint-config-airbnb-extended';
import prettierConfig from 'eslint-config-prettier';

const jsConfig = [
  { name: 'js/config', ...js.configs.recommended },
  plugins.stylistic,
  plugins.importX,
  ...configs.base.recommended,
  rules.base.importsStrict,
];

const reactConfig = [
  plugins.react,
  plugins.reactHooks,
  plugins.reactA11y,
  ...configs.react.recommended,
  rules.react.strict,
];

const typescriptConfig = [
  plugins.typescriptEslint,
  ...configs.base.typescript,
  rules.typescript.typescriptEslintStrict,
  ...configs.react.typescript,
];

const projectRules = {
  name: 'project/rules',
  rules: {
    '@typescript-eslint/no-explicit-any': 'error',
    '@typescript-eslint/ban-ts-comment': ['error', { 'ts-ignore': true }],
    'no-console': 'error',
    // React 19's ReactNode includes Promise, so this rule's autofix wrongly makes render callbacks async.
    '@typescript-eslint/promise-function-async': 'off',
    'react/jsx-fragments': ['error', 'syntax'],
    // `const [value] = useState(() => init)` is the idiomatic way to keep a lazily-created instance.
    'react/hook-use-state': 'off',
    'no-void': ['error', { allowAsStatement: true }],
    'import-x/prefer-default-export': 'off',
    'import-x/no-default-export': 'off',
    // The automatic JSX runtime needs no React import.
    'react/react-in-jsx-scope': 'off',
    'react/require-default-props': 'off',
    'react/jsx-props-no-spreading': 'off',
    // Return types of components / TanStack helpers are inferred; params stay typed via `strict`.
    '@typescript-eslint/explicit-module-boundary-types': 'off',
    'jsx-a11y/label-has-associated-control': ['error', { assert: 'either' }],
    '@typescript-eslint/naming-convention': [
      'error',
      { selector: 'interface', format: ['PascalCase'], prefix: ['I'] },
      { selector: 'typeAlias', format: ['PascalCase'], prefix: ['T'] },
      { selector: 'enum', format: ['PascalCase'], prefix: ['E'] },
    ],
  },
};

/** Type-aware rules: only for TypeScript files (they need the TS program). */
const typedRules = {
  name: 'project/typed-rules',
  files: ['**/*.ts', '**/*.tsx'],
  rules: {
    '@typescript-eslint/no-deprecated': 'error',
  },
};

const testRules = {
  name: 'project/tests',
  files: ['**/*.test.ts', '**/*.test.tsx', 'vitest.setup.ts', '__mocks__/**', 'src/test-utils/**'],
  rules: {
    'import-x/no-extraneous-dependencies': ['error', { devDependencies: true }],
  },
};

const nodeScripts = {
  name: 'project/node-scripts',
  files: ['scripts/**/*.mjs'],
  languageOptions: { globals: { console: 'readonly', process: 'readonly' } },
  rules: { 'no-console': 'off' },
};

const configFiles = {
  name: 'project/config-files',
  files: ['*.config.ts', '*.config.mjs', '*.config.js'],
  rules: {
    'import-x/no-extraneous-dependencies': ['error', { devDependencies: true }],
  },
};

/**
 * mindra-ui (src/mindra-ui) must stay portable: copied into another React project, it works as is.
 * Inside it: relative imports of its own files, react / react-dom, and nothing from the app.
 * Outside it: only the public entry (`@mindra-ui`) and its stylesheets (`@mindra-ui/styles/*`).
 */
const MINDRA_UI_MESSAGE =
  'mindra-ui is portable: import its own files by relative path, and only react / react-dom.';

/** `no-restricted-imports` options for mindra-ui files, allowing extra packages on top of react. */
const mindraUiImports = (extraPackages = []) => [
  'error',
  {
    patterns: [
      { group: ['@/*', '@mindra-ui', '@mindra-ui/*'], message: MINDRA_UI_MESSAGE },
      {
        regex: `^(?!(?:${['react', 'react-dom', ...extraPackages].join('|')})(?:/|$)|\\.{1,2}(?:/|$))`,
        message: MINDRA_UI_MESSAGE,
      },
    ],
  },
];

const mindraUiBoundary = {
  name: 'project/mindra-ui-boundary',
  files: ['src/mindra-ui/**/*.{ts,tsx}'],
  rules: {
    'no-restricted-imports': mindraUiImports(),
    'import-x/no-restricted-paths': [
      'error',
      {
        zones: [
          {
            target: './src/mindra-ui',
            from: './src',
            except: ['./mindra-ui'],
            message: MINDRA_UI_MESSAGE,
          },
        ],
      },
    ],
  },
};

const mindraUiTooling = [
  {
    name: 'project/mindra-ui-scripts',
    files: ['src/mindra-ui/scripts/**/*.ts'],
    rules: {
      'no-restricted-imports': mindraUiImports(['node:\\w+']),
      // Scripts run with plain `node`, which needs the `.ts` extension on relative imports.
      'import-x/extensions': ['error', 'always', { ignorePackages: true }],
    },
  },
  {
    name: 'project/mindra-ui-playground',
    files: ['src/mindra-ui/playground/**/*.{ts,tsx}'],
    rules: { 'no-restricted-imports': mindraUiImports(['@fontsource-variable/[\\w-]+']) },
  },
  {
    name: 'project/mindra-ui-playground-config',
    files: ['src/mindra-ui/playground/vite.config.ts'],
    rules: {
      'no-restricted-imports': mindraUiImports(['vite', '@vitejs/plugin-react', 'node:\\w+']),
      'import-x/no-extraneous-dependencies': ['error', { devDependencies: true }],
    },
  },
  // Last, so tests anywhere in the library (playground, scripts) may use the test tooling.
  {
    name: 'project/mindra-ui-tests',
    files: ['src/mindra-ui/**/*.test.{ts,tsx}'],
    rules: {
      'no-restricted-imports': mindraUiImports(['vitest', '@testing-library/[\\w-]+', 'node:\\w+']),
    },
  },
];

const MINDRA_UI_CONSUMER_MESSAGE =
  'Import mindra-ui through its public entry `@mindra-ui` (or `@mindra-ui/styles/*`).';

const mindraUiConsumerPatterns = [
  { regex: '^@mindra-ui/(?!styles/)', message: MINDRA_UI_CONSUMER_MESSAGE },
  { regex: '^\\.{1,2}/(?:.*/)?mindra-ui(?:/|$)', message: MINDRA_UI_CONSUMER_MESSAGE },
  { group: ['@/mindra-ui', '@/mindra-ui/*'], message: MINDRA_UI_CONSUMER_MESSAGE },
];

/**
 * The app's layers (docs/conventions.md). An import may only point down this list:
 *   pages, router → features → components → lib, i18n, constants
 * A feature is used through its entry (`@/features/<name>`), never through a file inside it.
 */
const LAYERS_MESSAGE =
  'Imports go one way: pages → features → components → lib / i18n (docs/conventions.md).';
const FEATURE_ENTRY_MESSAGE =
  'Import a feature through its entry (`@/features/<name>`); inside the feature use relative paths.';
const SERVER_IMPORTS_MESSAGE =
  'server/ may take from src/ only `@/lib/<file>` and `@/features/<name>/schemas`: anything else pulls browser code into the Node bundle.';

const appBoundaries = {
  name: 'project/app-boundaries',
  files: ['src/**/*.{ts,tsx}', 'server/**/*.ts', 'scripts/**/*.ts'],
  ignores: ['src/mindra-ui/**'],
  rules: {
    'no-restricted-imports': [
      'error',
      {
        patterns: [
          ...mindraUiConsumerPatterns,
          { regex: '^@/features/[^/]+/.+', message: FEATURE_ENTRY_MESSAGE },
        ],
      },
    ],
    'import-x/no-restricted-paths': [
      'error',
      {
        zones: [
          {
            target: './src',
            from: './src/mindra-ui',
            except: ['./index.ts', './styles'],
            message: MINDRA_UI_CONSUMER_MESSAGE,
          },
          {
            target: ['./src/lib', './src/i18n', './src/constants'],
            from: [
              './src/components',
              './src/features',
              './src/pages',
              './src/providers',
              './src/router.tsx',
            ],
            message: LAYERS_MESSAGE,
          },
          {
            target: './src/components',
            from: ['./src/features', './src/pages', './src/providers', './src/router.tsx'],
            message: LAYERS_MESSAGE,
          },
          {
            target: './src/features',
            from: ['./src/components', './src/pages', './src/providers', './src/router.tsx'],
            message: LAYERS_MESSAGE,
          },
        ],
      },
    ],
  },
};

/** After `appBoundaries`, whose `no-restricted-imports` it replaces for the server. */
const serverBoundary = {
  name: 'project/server-boundary',
  files: ['server/**/*.ts'],
  rules: {
    'no-restricted-imports': [
      'error',
      {
        patterns: [
          ...mindraUiConsumerPatterns,
          {
            regex: '^@/(?!lib/[^/]+$|features/[^/]+/schemas$|test-utils(?:/|$))',
            message: SERVER_IMPORTS_MESSAGE,
          },
          { regex: '^(?:\\.\\./)+src(?:/|$)', message: SERVER_IMPORTS_MESSAGE },
        ],
      },
    ],
  },
};

export default defineConfig([
  globalIgnores(['dist/**', 'coverage/**', '.claude/**']),
  ...jsConfig,
  ...reactConfig,
  ...typescriptConfig,
  projectRules,
  typedRules,
  testRules,
  configFiles,
  nodeScripts,
  mindraUiBoundary,
  ...mindraUiTooling,
  appBoundaries,
  serverBoundary,
  prettierConfig,
]);
