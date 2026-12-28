import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { FIN02_FORMS } from '@/test-utils';

const FEATURES = path.resolve(import.meta.dirname, 'features');
const PAGES = path.resolve(import.meta.dirname, 'pages');

/** The features whose screens and forms are the catalogues of FIN-02. */
const FIN02_FEATURES = [
  'account',
  'accounting-policy',
  'approval',
  'cash-flow-mapping',
  'cash-source',
  'currency',
  'default-account',
  'expense-item',
  'fiscal-year',
  'misa-account',
  'numbering-rule',
  'project',
  'report-line',
  'sample-entry',
  'voucher-type',
];

/** Confirmations with a reason: Esc is their "Không", and nothing is asked (mục 2.3 dòng 8). */
const CONFIRMATIONS = [
  'approval/components/approval-send-dialog.tsx',
  'fiscal-year/components/period-lock-dialog.tsx',
  'fiscal-year/components/period-reopen-dialog.tsx',
];

/** A form of the page, not of a dialog: `router.leave.test.tsx` and `fin02-leave.test.tsx`. */
const PAGE_FORMS = ['voucher-type/components/voucher-type-detail.tsx'];

interface ISourceFile {
  name: string;
  source: string;
}

const readFeature = (feature: string): ISourceFile[] =>
  readdirSync(path.join(FEATURES, feature), { recursive: true, encoding: 'utf8' })
    .filter((name) => /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name))
    .map((name) => ({
      name: `${feature}/${name.split(path.sep).join('/')}`,
      source: readFileSync(path.join(FEATURES, feature, name), 'utf8'),
    }));

/** The pages that use a feature of FIN-02, as `pages/<file>`. */
const readPages = (): ISourceFile[] =>
  readdirSync(PAGES)
    .filter((name) => name.endsWith('.tsx') && !name.endsWith('.test.tsx'))
    .map((name) => ({
      name: `pages/${name}`,
      source: readFileSync(path.join(PAGES, name), 'utf8'),
    }))
    .filter(({ source }) =>
      FIN02_FEATURES.some(
        // A decision on a request is asked for by other modules too.
        (feature) => feature !== 'approval' && source.includes(`'@/features/${feature}'`),
      ),
    );

const isFormInDialog = (source: string): boolean =>
  source.includes('<Dialog') &&
  (/<form\b/.test(source) || /\buseForm[<(]/.test(source) || /\buse\w+Form\(/.test(source));

/** Forms in a dialog that are left without `useFormLeave`. */
const findUnguardedForms = (files: ISourceFile[]): string[] =>
  files
    .filter(({ source }) => isFormInDialog(source) && !source.includes('useFormLeave('))
    .map(({ name }) => name);

/** Users of `useFormLeave` that no test over the forms opens. */
const findUntestedForms = (files: ISourceFile[], tested: string[]): string[] =>
  files
    .filter(({ name, source }) => source.includes('useFormLeave(') && !tested.includes(name))
    .map(({ name }) => name);

/**
 * Files that look at the failure of a read themselves, and why they may. Each shows a sentence
 * beside a field or in a form that stays as it is: none takes a screen or a dialog away.
 */
const READS_APART: Record<string, string> = {
  'accounting-policy/components/policy-sections.tsx':
    'says once that both parts lost the connection, while neither has anything to show',
  'cash-flow-mapping/use-cash-flow-lookup.ts': 'the answer of "Thử tra", under its own button',
  'cash-source/components/cash-source-bank-fields.tsx': 'a sentence in the list of banks',
  'cash-source/components/cash-source-wallet-field.tsx': 'a sentence in the list of wallets',
  'cash-source/components/custodian-dialog.tsx': 'a sentence in the form, which stays',
  'cash-source/use-linked-cash-source.ts':
    'the source a link names, read once before the list shows',
  'fiscal-year/components/period-history-dialog.tsx': 'a sentence under the lines, which stay',
  'fiscal-year/components/period-lock-dialog.tsx': 'looks at the data first; no form is lost',
  'misa-account/use-misa-account-edit.ts': 'a sentence in the form, which stays',
  'numbering-rule/components/numbering-rule-head.tsx': 'a sentence in the form, which stays',
  'numbering-rule/use-numbering-rule-form.ts': 'a sentence in the form, which stays',
  'sample-entry/use-sample-entry-cash-flow.ts': 'a sentence in the field it is about',
};

/** `const banks = useBankListQuery(…)`: the names that hold the result of a query. */
const findQueryNames = (source: string): string[] =>
  [...source.matchAll(/const (\w+) = use\w*(?:Query|Choices)\(/g)].flatMap(
    ([, name]) => name ?? [],
  );

/**
 * A file that asks a query whether it failed, by any of the ways TanStack Query offers, instead of
 * `useKeptRead`: shown before asking whether there is something on screen, it takes that away. The
 * `error` of a mutation is no read, and is left alone.
 */
const hasOwnReadRule = (source: string): boolean => {
  const names = findQueryNames(source);
  return (
    /\bis(?:Loading|Refetch)?Error\b(?!=)/.test(source) ||
    /\bstatus === 'error'/.test(source) ||
    /\bthrow (?:\w+\.)*error\b/.test(source) ||
    /const \{[^}]*\berror\b[^}]*\} = use\w*Query\(/.test(source) ||
    names.some((name) => new RegExp(`\\b${name}\\.error\\b`).test(source))
  );
};

const findOwnReadRules = (files: ISourceFile[]): string[] =>
  files.filter(({ source }) => hasOwnReadRule(source)).map(({ name }) => name);

const findOwnBlockers = (files: ISourceFile[]): string[] =>
  files.filter(({ source }) => /\buseBlocker\(/.test(source)).map(({ name }) => name);

const files = [...FIN02_FEATURES.flatMap(readFeature), ...readPages()];

describe('the source of FIN-02 (US-19, R11)', () => {
  it('leaves every form of a dialog through useFormLeave, confirmations apart', () => {
    expect(findUnguardedForms(files).toSorted()).toEqual(CONFIRMATIONS);
  });

  it('has every form in the table of FIN02_FORMS, whose test leaves it', () => {
    const tested = [...FIN02_FORMS.flatMap((form) => form.files), ...PAGE_FORMS];
    expect(findUntestedForms(files, tested)).toEqual([]);
  });

  it('asks about unsaved input in one place, LeaveGuard', () => {
    expect(findOwnBlockers(files.filter(({ name }) => name !== 'pages/leave-guard.tsx'))).toEqual(
      [],
    );
  });

  it('decides what a failed read shows in one place, useKeptRead', () => {
    expect(findOwnReadRules(files).toSorted()).toEqual(Object.keys(READS_APART).toSorted());
  });
});

describe('the checks themselves', () => {
  const file = (source: string): ISourceFile[] => [{ name: 'new.tsx', source }];

  it.each([
    'const form = useForm<T>({});\nreturn <Dialog open><form /></Dialog>;',
    'const form = useCurrencyForm(row);\nreturn <Dialog open />;',
    'return <Dialog open><form onSubmit={save}>',
  ])('name a form in a dialog that is not left through the hook', (source) => {
    expect(findUnguardedForms(file(source))).toEqual(['new.tsx']);
  });

  it('name a form that is in no table', () => {
    expect(findUntestedForms(file('useFormLeave({ isDirty, onClose })'), [])).toEqual(['new.tsx']);
  });

  it.each([
    'if (query.isError) return renderError();',
    'if (isError) {',
    'if (query.isLoadingError) {',
    'if (error) throw error;',
    'throw query.error;',
    "if (query.status === 'error') return null;",
    'const failed = reads.find((read) => read.isError);',
    'const failed = reads.find((read) => read.isLoadingError);',
    'const query = useCurrencyListQuery();\nif (query.error) return renderError();',
    'const { data, error } = useCurrencyListQuery();',
  ])('name a screen with a rule of its own: %s', (source) => {
    expect(findOwnReadRules(file(source))).toEqual(['new.tsx']);
  });

  it('leave the failure of a write alone', () => {
    const source = 'const save = useCreateCurrencyMutation(onSaved);\nif (save.error) return null;';
    expect(findOwnReadRules(file(source))).toEqual([]);
  });

  it('name a blocker of a page', () => {
    expect(findOwnBlockers(file('const blocker = useBlocker(isDirty);'))).toEqual(['new.tsx']);
  });
});
