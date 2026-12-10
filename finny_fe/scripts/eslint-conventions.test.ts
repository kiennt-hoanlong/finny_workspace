// @vitest-environment node
import path from 'node:path';

import { ESLint } from 'eslint';

const CONVENTION_RULES = new Set([
  'max-lines',
  'max-lines-per-function',
  'no-alert',
  'no-restricted-imports',
  'no-restricted-syntax',
  'react/jsx-no-literals',
]);

const eslint = new ESLint({
  cwd: path.resolve(import.meta.dirname, '..'),
  // Only the convention rules: the fixtures are not on disk, so type-aware rules cannot run.
  ruleFilter: ({ ruleId }) => CONVENTION_RULES.has(ruleId),
  overrideConfig: { languageOptions: { parserOptions: { projectService: false } } },
});

/** `<rule id>: <message>` of each convention error for `code` linted as if it lived at `filePath`. */
const getConventionErrors = async (filePath: string, code: string): Promise<string[]> => {
  const [result] = await eslint.lintText(`${code}\n`, { filePath });
  return (result?.messages ?? [])
    .filter((message) => message.ruleId !== null && CONVENTION_RULES.has(message.ruleId))
    .map((message) => `${message.ruleId ?? ''}: ${message.message}`);
};

const statements = (count: number): string =>
  Array.from({ length: count }, (_, index) => `export const value${index} = ${index};`).join('\n');

const functionOf = (lines: number): string =>
  `export const sum = (): number => {\n${Array.from({ length: lines - 2 }, (_, index) => `  const value${index} = ${index};`).join('\n')}\n};`;

const COMPONENT = 'src/features/partner/components/tmp.tsx';
const HOOKS = 'src/features/partner/hooks.ts';

describe('React conventions of the app', () => {
  it.each([
    [
      'text written in JSX',
      COMPONENT,
      'export const A = () => <p>Hello</p>;',
      'react/jsx-no-literals',
    ],
    [
      'text written as a JSX expression',
      COMPONENT,
      "export const A = () => <p>{'Hello'}</p>;",
      'react/jsx-no-literals',
    ],
    [
      'text in an attribute the user reads',
      COMPONENT,
      'export const A = () => <input placeholder="Search" />;',
      'locale files',
    ],
    [
      'text chosen by a condition in JSX',
      COMPONENT,
      "export const A = ({ isOpen }: { isOpen: boolean }) => <p>{isOpen ? 'Close' : null}</p>;",
      'locale files',
    ],
    ['Vietnamese text in a string', HOOKS, "export const label = 'Nạp tiền';", 'locale files'],
    ['Vietnamese text in a template', HOOKS, 'export const label = `Xin chào`;', 'locale files'],
    [
      'a constant compared as text',
      HOOKS,
      "export const isAdmin = (role: string) => role === 'ADMIN';",
      'Compare with the constant',
    ],
    [
      'a constant as a switch case',
      HOOKS,
      "export const f = (s: string) => { switch (s) { case 'DRAFT': return 1; default: return 0; } };",
      'Compare with the constant',
    ],
    ['a hex color', COMPONENT, "export const color = '#22C55E';", 'No color written in code'],
    [
      'an rgb color',
      COMPONENT,
      "export const color = 'rgba(0, 0, 0, 0.5)';",
      'No color written in code',
    ],
    [
      'a color inside a longer value',
      COMPONENT,
      "export const border = '1px solid #ccc';",
      'No color written in code',
    ],
    [
      'a function called in place inside JSX',
      COMPONENT,
      'export const A = ({ n }: { n: number }) => <p>{(() => n + 1)()}</p>;',
      'No function called in place',
    ],
    [
      'a cast through unknown',
      HOOKS,
      'export const f = (value: string) => value as unknown as number;',
      'cast through `unknown`',
    ],
    [
      'a query key written outside queries.ts',
      HOOKS,
      "export const options = { queryKey: ['partners'] };",
      'key factory',
    ],
    [
      'fetch outside src/lib',
      HOOKS,
      "export const load = async () => fetch('/api/partners');",
      'Only src/lib calls fetch',
    ],
    [
      'the API client outside api.ts',
      HOOKS,
      "import { apiClient } from '@/lib';\nexport const client = apiClient;",
      'no-restricted-imports',
    ],
    [
      'a browser dialog',
      COMPONENT,
      'export const ask = () => window.confirm(String(1));',
      'no-alert',
    ],
    ['a component file over 200 lines', COMPONENT, statements(201), 'max-lines'],
    ['a page file over 300 lines', 'src/pages/tmp-page.tsx', statements(301), 'max-lines'],
    ['a hooks file over 150 lines', HOOKS, statements(151), 'max-lines'],
    [
      'a function over 30 lines in src/lib',
      'src/lib/tmp.ts',
      functionOf(31),
      'max-lines-per-function',
    ],
  ])('rejects %s', async (_case, filePath, code, expected) => {
    expect(await getConventionErrors(filePath, code)).toEqual([expect.stringContaining(expected)]);
  });

  it.each([
    [
      'text that comes from t()',
      COMPONENT,
      "export const A = ({ t }: { t: (key: string) => string }) => <p>{t('list.empty')}</p>;",
    ],
    [
      'punctuation between two values',
      COMPONENT,
      'export const A = ({ a, b }: { a: string; b: string }) => <p>{a}: {b}</p>;',
    ],
    [
      'a variant chosen by a condition',
      COMPONENT,
      "export const A = ({ isOn }: { isOn: boolean }) => <input className={isOn ? 'on' : 'off'} />;",
    ],
    [
      'a hash link that only starts like a color',
      COMPONENT,
      'export const A = ({ label }: { label: string }) => <a href="#address">{label}</a>;',
    ],
    ['an HTTP method', HOOKS, "export const isWrite = (method: string) => method !== 'GET';"],
    [
      'attributes that are not text',
      COMPONENT,
      'export const A = () => <input className="field" id="partner-name" type="number" />;',
    ],
    [
      'a comparison with the constant',
      HOOKS,
      "import { EUserRole } from '@finny/shared';\nexport const isAdmin = (role: string) => role === EUserRole.Admin;",
    ],
    [
      'a DOM tag name',
      HOOKS,
      "export const isInput = (target: Element) => target.tagName === 'INPUT';",
    ],
    [
      'a query key in queries.ts',
      'src/features/partner/queries.ts',
      "export const partnerKeys = { all: ['partners'] as const };\nexport const options = { queryKey: ['partners'] };",
    ],
    ['fetch in src/lib', 'src/lib/tmp.ts', "export const load = async () => fetch('/api/x');"],
    [
      'the API client in api.ts',
      'src/features/partner/api.ts',
      "import { apiClient } from '@/lib';\nexport const client = apiClient;",
    ],
    ['a component file of 200 lines', COMPONENT, statements(200)],
    ['a page file of 300 lines', 'src/pages/tmp-page.tsx', statements(300)],
    ['a function of 30 lines in src/lib', 'src/lib/tmp.ts', functionOf(30)],
    [
      'literal text and values in a test',
      'src/features/partner/components/tmp.test.tsx',
      "export const A = ({ role }: { role: string }) => <p>{role === 'ADMIN' ? 'Quản trị' : 'User'}</p>;",
    ],
    [
      'the library, which has its own rules',
      'src/mindra-ui/components/tmp.tsx',
      'export const A = () => <p>Hello</p>;',
    ],
  ])('allows %s', async (_case, filePath, code) => {
    expect(await getConventionErrors(filePath, code)).toEqual([]);
  });
});
