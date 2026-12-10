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

const TEST_FILES = ['**/*.test.ts', '**/*.test.tsx', 'src/test-utils/**'];

const testRules = {
  name: 'project/tests',
  files: [...TEST_FILES, 'vitest.setup.ts', '__mocks__/**'],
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
  // Last, so tests anywhere in the library (playground, scripts) and the shared test helpers
  // (src/mindra-ui/testing) may use the test tooling.
  {
    name: 'project/mindra-ui-tests',
    files: ['src/mindra-ui/**/*.test.{ts,tsx}', 'src/mindra-ui/testing/**/*.ts'],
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

const API_CLIENT_MESSAGE =
  'Only `api.ts` of a feature calls the API client: components and hooks go through hooks.ts → queries.ts → api.ts.';

const appImportPatterns = [
  ...mindraUiConsumerPatterns,
  { regex: '^@/features/[^/]+/.+', message: FEATURE_ENTRY_MESSAGE },
];

const apiClientPaths = ['@/lib', '@/lib/api-client'].map((name) => ({
  name,
  importNames: ['apiClient', 'bffClient'],
  message: API_CLIENT_MESSAGE,
}));

const appBoundaries = {
  name: 'project/app-boundaries',
  files: ['src/**/*.{ts,tsx}', 'server/**/*.ts', 'scripts/**/*.ts'],
  ignores: ['src/mindra-ui/**'],
  rules: {
    'no-restricted-imports': ['error', { paths: apiClientPaths, patterns: appImportPatterns }],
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

/** After `appBoundaries`: the files that may import the API client. */
const apiClientUsers = {
  name: 'project/api-client-users',
  files: ['src/features/*/api.ts', ...TEST_FILES],
  ignores: appBoundaries.ignores,
  rules: { 'no-restricted-imports': ['error', { patterns: appImportPatterns }] },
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

/**
 * How app code is written (docs/conventions.md, section 4). Each rule here has a line in that
 * document. mindra-ui and the tests are left out: the library has its own rules, and a
 * test states literal text and values on purpose.
 */
const APP_SOURCE = {
  files: ['src/**/*.{ts,tsx}'],
  ignores: ['src/mindra-ui/**', ...TEST_FILES],
};

/** A rule set again replaces its options, so the options the presets gave it are repeated. */
const presetOptions = (ruleName) => {
  const preset = [...jsConfig, ...reactConfig, ...typescriptConfig].findLast(
    (config) => config.rules?.[ruleName],
  );
  return preset.rules[ruleName].slice(1);
};

const withMessage = (message, ...selectors) => selectors.map((selector) => ({ selector, message }));

const CONSTANT_VALUE = '/^[A-Z][A-Z0-9]+(?:_[A-Z0-9]+)*$/';
// `element.tagName === 'INPUT'` and `method === 'POST'` are not constants of the app.
const DOM_OR_HTTP_NAME = '/^(?:tagName|nodeName|method)$/';
// A hex color or a color function, alone or inside a longer value such as `1px solid #ccc`.
const COLOR_VALUE =
  '/(?:^|[\\s:(,])(?:#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\\w-])|(?:rgb|hsl)a?\\()/';
// Latin letters with diacritics, which covers Vietnamese.
const ACCENTED_TEXT = '/[\\u00C0-\\u1EF9]/';
const TEXT_ATTRIBUTE = '/^(?:placeholder|title|alt|label|aria-label|aria-description)$/';

const conventionSyntax = {
  inlineFunctionInJsx: withMessage(
    'No function called in place inside JSX: compute the value above `return`, or extract a component.',
    'JSXExpressionContainer CallExpression > :matches(ArrowFunctionExpression, FunctionExpression).callee',
  ),
  constantAsText: withMessage(
    'Compare with the constant (EUserRole.Admin, EPartnerStatus.Active, EApiErrorCode.X of @finny/shared), not with its text.',
    `BinaryExpression[operator=/^[!=]==?$/]:not([left.property.name=${DOM_OR_HTTP_NAME}]):not([left.name=${DOM_OR_HTTP_NAME}]) > Literal[value=${CONSTANT_VALUE}]`,
    `SwitchCase > Literal.test[value=${CONSTANT_VALUE}]`,
  ),
  color: withMessage(
    'No color written in code: style in a CSS Module with the --mindra-* tokens.',
    `Literal[value=${COLOR_VALUE}]`,
    `TemplateElement[value.raw=${COLOR_VALUE}]`,
  ),
  hardcodedText: withMessage(
    'Text shown to the user comes from the locale files through t().',
    `Literal[value=${ACCENTED_TEXT}]`,
    `TemplateElement[value.raw=${ACCENTED_TEXT}]`,
    `JSXAttribute[name.name=${TEXT_ATTRIBUTE}] > Literal`,
    // `{isOpen ? 'Close' : 'Open'}`, which react/jsx-no-literals lets through.
    ':matches(JSXElement, JSXFragment) > JSXExpressionContainer > :matches(ConditionalExpression, LogicalExpression) > Literal[value=/[A-Za-z]/]',
  ),
  castThroughUnknown: withMessage(
    'A cast through `unknown` hides a wrong type: fix the type or the zod schema.',
    'TSAsExpression > TSAsExpression',
  ),
  queryKey: withMessage(
    'Query keys come from the key factory in `queries.ts` of the feature.',
    'Property[key.name="queryKey"] > ArrayExpression.value',
  ),
  fetch: withMessage(
    'Only src/lib calls fetch: everything else goes through `api.ts` and the API client.',
    'CallExpression[callee.name="fetch"]',
    'CallExpression[callee.property.name="fetch"]',
  ),
};

/** `no-restricted-syntax` with every convention, minus the ones a kind of file is the home of. */
const restrictedSyntax = (...allowed) => [
  'error',
  ...presetOptions('no-restricted-syntax'),
  ...Object.entries(conventionSyntax)
    .filter(([name]) => !allowed.includes(name))
    .flatMap(([, selectors]) => selectors),
];

const maxLines = (max) => ['error', { max, skipBlankLines: true, skipComments: true }];

const reactConventions = [
  {
    name: 'project/react-conventions',
    ...APP_SOURCE,
    rules: {
      // The browser dialogs cannot be styled, translated or tested: use the mindra-ui Dialog.
      'no-alert': 'error',
      'react/jsx-no-literals': [
        'error',
        { noStrings: true, ignoreProps: true, allowedStrings: [':', '/', '·', '–', '(', ')'] },
      ],
      'no-restricted-syntax': restrictedSyntax(),
    },
  },
  {
    name: 'project/react-conventions-lib',
    files: ['src/lib/**/*.ts'],
    ignores: APP_SOURCE.ignores,
    rules: { 'no-restricted-syntax': restrictedSyntax('fetch') },
  },
  {
    name: 'project/react-conventions-queries',
    files: ['src/features/*/queries.ts'],
    rules: { 'no-restricted-syntax': restrictedSyntax('queryKey') },
  },
  // File lengths. A file over its limit is split, not exempted.
  {
    name: 'project/length-component',
    files: ['src/**/*.tsx'],
    ignores: APP_SOURCE.ignores,
    rules: { 'max-lines': maxLines(200) },
  },
  {
    name: 'project/length-page',
    files: ['src/pages/**/*.tsx'],
    ignores: APP_SOURCE.ignores,
    rules: { 'max-lines': maxLines(300) },
  },
  {
    name: 'project/length-hooks',
    files: ['src/**/hooks.ts', 'src/**/use-*.{ts,tsx}'],
    ignores: APP_SOURCE.ignores,
    rules: { 'max-lines': maxLines(150) },
  },
  {
    name: 'project/length-pure-function',
    files: ['src/lib/**/*.ts', 'src/features/*/format.ts'],
    ignores: APP_SOURCE.ignores,
    rules: { 'max-lines-per-function': maxLines(30) },
  },
];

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
  apiClientUsers,
  serverBoundary,
  ...reactConventions,
  prettierConfig,
]);
