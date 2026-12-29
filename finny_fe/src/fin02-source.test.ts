import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import {
  FIN01_DIALOG_SCREENS,
  FIN01_FORMS,
  FIN01_LEADS_AWAY,
  FIN01_OPENERS,
  FIN02_CHOICES,
  FIN02_DIALOG_SCREENS,
  FIN02_FORMS,
  FIN02_OPENERS,
  FIN03_FORMS,
  FIN03_LEADS_AWAY,
} from '@/test-utils';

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

/** The features of FIN-01 and FIN-03 that keep what is typed by the same rules. */
const OTHER_FEATURES = [
  'access-review',
  'company',
  'department',
  'employee',
  'partner',
  'payroll-request',
  'pending-approval',
  'profile',
  'record-history',
  'role',
  'user',
];

/** Confirmations with a reason: Esc is their "Không", and nothing is asked (mục 2.3 dòng 8). */
const CONFIRMATIONS = [
  'approval/components/approval-send-dialog.tsx',
  // UC 4.8 bước 3: "Không" and Esc close it, a reason typed or not.
  'employee/components/approval-dialog.tsx',
  'fiscal-year/components/period-lock-dialog.tsx',
  'fiscal-year/components/period-reopen-dialog.tsx',
  'partner/components/partner-import-row-dialogs.tsx',
  'partner/components/partner-merge-reject-dialog.tsx',
];

/** "Hộp chỉ có ô chọn … bấm "Hủy" thì đóng ngay, không hỏi" (FIN-03 mục 6). */
const PICKERS = [
  // `fin03-dialogs.test.tsx`: TC-04 H16.
  'partner/components/partner-merge-suggest-dialog.tsx',
];

/** Forms the tables do not open, and the test that leaves them. */
const FORMS_APART: Record<string, string> = {
  'partner/components/edit-partner-company-setting-dialog.tsx':
    'no page opens it yet: `partner-company-setting-card.test.tsx`',
  'voucher-type/components/voucher-type-detail.tsx':
    'a form of the page: `router.leave.test.tsx` and `fin02-leave.test.tsx`',
};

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

/** The pages that use one of these features, as `pages/<file>`. */
const readPages = (features: string[]): ISourceFile[] =>
  readdirSync(PAGES)
    .filter((name) => name.endsWith('.tsx') && !name.endsWith('.test.tsx'))
    .map((name) => ({
      name: `pages/${name}`,
      source: readFileSync(path.join(PAGES, name), 'utf8'),
    }))
    .filter(({ source }) =>
      features.some(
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
    .filter(
      ({ source }) =>
        isFormInDialog(source) &&
        // The hook of the form may hold it, or the dialog around its frame.
        !/\buseFormLeave\(|\bleaving\.requestClose\b/.test(source),
    )
    .map(({ name }) => name);

/** Users of `useFormLeave` that no test over the forms opens. */
const findUntestedForms = (files: ISourceFile[], tested: string[]): string[] =>
  files
    .filter(({ name, source }) => source.includes('useFormLeave(') && !tested.includes(name))
    .map(({ name }) => name);

/**
 * Files that look at the failure of a read themselves, and why they may. Each shows a sentence
 * beside something that stays as it is: none takes away what is on screen because reading it again
 * failed, but for a right or a thing that is gone.
 */
const READS_APART: Record<string, string> = {
  'accounting-policy/components/policy-sections.tsx':
    'says once that both parts lost the connection, while neither has anything to show',
  'cash-flow-mapping/use-cash-flow-lookup.ts': 'the answer of "Thử tra", under its own button',
  'cash-source/components/cash-source-wallet-field.tsx': 'a sentence in the list of wallets',
  'cash-source/use-linked-cash-source.ts':
    'the source a link names, read once before the list shows',
  'employee/components/approval-dialog.tsx': 'a sentence in the dialog, under what was read',
  'fiscal-year/components/period-history-dialog.tsx': 'a sentence under the lines, which stay',
  'numbering-rule/components/numbering-rule-head.tsx': 'a sentence in the form, which stays',
  'numbering-rule/use-numbering-rule-form.ts': 'a sentence in the form, which stays',
  'pages/company-detail-page.tsx': 'throws only while there is no company to show',
  'pages/partner-code-change-page.tsx': 'throws only while there is no request to show',
  'pages/partner-loader.tsx': 'throws only while there is no partner to show',
  'pages/partner-merge-suggestion-loader.tsx': 'throws only while there is no suggestion to show',
  'pages/roles-page.tsx': 'a sentence over the matrix, which stays with the cells not saved',
  'pages/user-loader.tsx': 'throws only while there is no user to show',
  'partner/components/bank-lookup.tsx': 'told by the field around it, which reads the banks',
  'partner/components/partner-bank-account-content.tsx':
    'a sentence over the rows of the card, which stay',
  'partner/components/partner-company-setting-card.tsx':
    'a sentence over the rows of the card, which stay',
  'partner/components/partner-import-query-state.tsx': 'only while there is no list to show',
  'partner/components/partner-merge-picker.tsx': 'a sentence in the list of partners found',
  'payroll-request/components/my-payroll-requests.tsx': 'a sentence over the rows, which stay',
  'pending-approval/use-pending-approvals.ts':
    'fails only while neither of its two lists was ever read',
  'role/components/company-roles-section.tsx': 'a sentence over the roles, which stay',
  'sample-entry/use-sample-entry-cash-flow.ts': 'a sentence in the field it is about',
};

/** `const banks = useBankListQuery(…)`: the names that hold the result of a query. */
const findQueryNames = (source: string): string[] =>
  [...source.matchAll(/const (\w+) = use\w*(?:Query|Choices)\(/g)].flatMap(
    ([, name]) => name ?? [],
  );

/** `save.isError` of a mutation is no read either. */
const withoutWriteFailures = (source: string): string =>
  [...source.matchAll(/const (\w+) = use\w*Mutation\(/g)].reduce(
    (rest, [, name]) => rest.replaceAll(`${name}.isError`, ''),
    source,
  );

/**
 * A file that asks a query whether it failed, by any of the ways TanStack Query offers, instead of
 * `useKeptRead`: shown before asking whether there is something on screen, it takes that away. The
 * `error` of a mutation is no read, and is left alone.
 */
const hasOwnReadRule = (source: string): boolean => {
  const names = findQueryNames(source);
  return (
    /\bis(?:Loading|Refetch)?Error\b(?!=)/.test(withoutWriteFailures(source)) ||
    /\bstatus === 'error'/.test(source) ||
    /\bthrow (?:\w+\.)*error\b/.test(source) ||
    /const \{[^}]*\berror\b[^}]*\} = use\w*Query\(/.test(source) ||
    names.some((name) => new RegExp(`\\b${name}\\.error\\b`).test(source))
  );
};

const findOwnReadRules = (files: ISourceFile[]): string[] =>
  files.filter(({ source }) => hasOwnReadRule(source)).map(({ name }) => name);

/** A dialog that is nothing on screen until its reads are back, instead of `ReadGateDialog`. */
const isSilentGate = (source: string): boolean =>
  /Dialog\b/.test(source) &&
  /\buse(?:KeptRead|\w+Query)\(/.test(source) &&
  /if \([^\n]*(?:\bdata\b|[fF]ailure\b|\.error\b|\bisPending\b)[^\n]*\) (?:\{\s*)?return null/.test(
    source,
  );

const findSilentGates = (files: ISourceFile[]): string[] =>
  files.filter(({ source }) => isSilentGate(source)).map(({ name }) => name);

/** Lists that a form does not choose from, and what they are for. */
const NOT_CHOICES: Record<string, string> = {
  'accounting-policy/use-policy-year-editor.ts': 'names a regulation of a choice not saved yet',
  'cash-flow-mapping/components/cash-flow-mapping-filters.tsx': 'a filter of the page',
  'default-account/components/default-account-filters.tsx': 'a filter of the page',
  'expense-item/components/expense-item-detail-screen.tsx': 'names the group on the page',
  'sample-entry/hooks.ts': 'its query goes through useKeptRead in the form',
  'voucher-type/components/voucher-type-screen.tsx': 'counts the companies on the page',
};

/** `.data ?? []` of a query as it is: a list that failed looks like one with nothing in it. */
const hasSilentChoices = (source: string): boolean => {
  const names = findQueryNames(source).join('|');
  const isInline = /\buse\w+(?:Query|Choices)\([^;]*\)\.data(?:\?\.\w+)? \?\? \[\]/.test(source);
  const isNamed =
    names !== '' && new RegExp(`\\b(?:${names})\\.data(?:\\?\\.\\w+)? \\?\\? \\[\\]`).test(source);
  return isInline || isNamed || source.includes('(query.data ?? [])');
};

const findSilentChoices = (files: ISourceFile[]): string[] =>
  files.filter(({ source }) => hasSilentChoices(source)).map(({ name }) => name);

/** Given up on in a field only: no check across fields waits there, and the others are told. */
const GIVES_UP = [
  'cash-flow-mapping/schemas.ts',
  'default-account/schemas.ts',
  'report-line/schemas.ts',
];

/** `z.NEVER`: a field given up on stops the checks across fields, told one "Lưu" late. */
const findGivenUpFields = (files: ISourceFile[]): string[] =>
  files.filter(({ source }) => /\bz\.NEVER\b/.test(source)).map(({ name }) => name);

/** Boxes that cut on their own terms, and say so under them. */
const CUTS_APART = [
  // The number takes digits only: it counts the cut itself (issue #7).
  'account/components/account-text-fields.tsx',
  // Boxes of several lines, with a note of their own.
  'approval/components/approval-text-field.tsx',
  'fiscal-year/components/period-reason-field.tsx',
];

/** The opening tags of the plain boxes: those that cut a paste without a word. */
const findPlainBoxes = (source: string): string[] =>
  source.match(/<(?:Input|NumberInput|input|textarea)\s[^]*?\n?\s*\/>/g) ?? [];

/** A box with a limit that is neither `LimitedInput` nor told of a cut by `usePasteCut`. */
const findSilentCuts = (files: ISourceFile[]): string[] =>
  files
    .filter(({ source }) =>
      findPlainBoxes(source).some((box) => /\bmaxLength=/.test(box) && !/\bonPaste=/.test(box)),
    )
    .map(({ name }) => name);

/** The dialog of a screen in a state of its own: a late answer would close the one open by then. */
const findOwnDialogs = (files: ISourceFile[]): string[] =>
  files
    .filter(({ source }) =>
      /const \[(?!is)\w*(?:[dD]ialog|[eE]dit(?:ing|ed)|open)\w*, set\w+\] = useState\b/.test(
        source,
      ),
    )
    .map(({ name }) => name);

/**
 * Screens that keep their dialog themselves. The dialog holds its own write, so an answer that
 * comes once it was left reaches nobody (TC-02 E22).
 */
const KEEPS_DIALOG = [
  'partner/components/partner-bank-account-card.tsx',
  'partner/components/partner-company-setting-card.tsx',
];

/** Files that close a dialog themselves, with no answer of a write in sight. */
const CLOSES_APART: Record<string, string> = {
  'account/components/account-row-actions.tsx':
    'as the user closes a form: lets go of the account held for it',
  'accounting-policy/use-policy-year-editor.ts': 'a choice of a year not applied is only a draft',
  'sample-entry/use-sample-entry-actions.ts': 'as "Dùng lại" or "Xóa" is pressed in the detail',
};

/** `close()` in the code of a screen: given to a dialog as `onClose`, it is never called there. */
const findOwnCloses = (files: ISourceFile[]): string[] =>
  files
    .filter(
      ({ source }) =>
        /\buseOpenDialog<|\buse\w+Actions\(/.test(source) && /\b(?:\w+\.)?close\(\)/.test(source),
    )
    .map(({ name }) => name);

/** Screens whose hook holds a request of a dialog, and why it knows its dialog all the same. */
const HOLDS_WRITES: Record<string, string> = {
  'accounting-policy/use-policy-year-editor.ts': 'starts afresh (`reset`) as a dialog opens',
};

/**
 * A request kept beside `useOpenDialog`, not in the dialog that sends it: its answer reads the
 * dialog open by then as its own. "Dùng lại" has no dialog and asks `isClear`.
 */
const findHeldWrites = (files: ISourceFile[]): string[] =>
  files
    .filter(
      ({ source }) =>
        source.includes('useOpenDialog<') &&
        [...source.matchAll(/= use\w*Mutation\([^]*?\n {2}\S[^\n]*/g)].some(([call]) =>
          /\b(?:finish\w*|done)\(/.test(call),
        ),
    )
    .map(({ name }) => name);

const findOwnBlockers = (files: ISourceFile[]): string[] =>
  files.filter(({ source }) => /\buseBlocker\(/.test(source)).map(({ name }) => name);

/** Forms whose save opens another page, tested apart from the tables of `LEADS_AWAY`. */
const LEADS_AWAY_APART = [
  // `fin02-leave.test.tsx`: US-08 H51 and E65.
  'account/components/account-form-dialog.tsx',
  'voucher-type/components/voucher-type-detail.tsx',
];

const findOpenersOfPages = (files: ISourceFile[]): string[] =>
  files
    .filter(
      ({ source }) =>
        /\buse(?:FormLeave|UnsavedChanges)\(/.test(source) && /\bnavigate\(/.test(source),
    )
    .map(({ name }) => name);

/** Every feature, for the two rules that hold wherever there is a form. */
const allFeatures = readdirSync(FEATURES, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .flatMap(({ name }) => readFeature(name));

const fin02Files = [...FIN02_FEATURES.flatMap(readFeature), ...readPages(FIN02_FEATURES)];
const files = [
  ...FIN02_FEATURES.flatMap(readFeature),
  ...OTHER_FEATURES.flatMap(readFeature),
  ...readPages([...FIN02_FEATURES, ...OTHER_FEATURES]),
];

describe('the source of the screens (US-01 R48)', () => {
  it('leaves every form of a dialog through useFormLeave, confirmations and pickers apart', () => {
    expect(findUnguardedForms(files).toSorted()).toEqual([...CONFIRMATIONS, ...PICKERS].toSorted());
  });

  it('has every form in the table of FIN02_FORMS, whose test leaves it', () => {
    const tested = [
      ...[...FIN01_FORMS, ...FIN02_FORMS, ...FIN03_FORMS].flatMap((form) => form.files),
      ...Object.keys(FORMS_APART),
    ];
    expect(findUntestedForms(files, tested)).toEqual([]);
  });

  it('asks about unsaved input in one place, LeaveGuard', () => {
    const pages = files.filter(({ name }) => /^pages\/(?!leave-guard)/.test(name));
    expect(findOwnBlockers([...allFeatures, ...pages])).toEqual([]);
  });

  it('US-08 E75 has every form that opens another page in the tables of LEADS_AWAY', () => {
    const tested = [...FIN01_LEADS_AWAY, ...FIN03_LEADS_AWAY].flatMap((row) => row.files);
    const known = new Set([...tested, ...LEADS_AWAY_APART]);
    expect(findOpenersOfPages(allFeatures).filter((name) => !known.has(name))).toEqual([]);
  });

  it('decides what a failed read shows in one place, useKeptRead', () => {
    expect(findOwnReadRules(files).toSorted()).toEqual(Object.keys(READS_APART).toSorted());
  });

  it('US-01 R94 answers the press that opens a dialog before its reads are back', () => {
    expect(findSilentGates(files)).toEqual([]);
  });

  it('US-01 R94 has every dialog that reads before it opens in the table of FIN02_OPENERS', () => {
    const tested = new Set([...FIN01_OPENERS, ...FIN02_OPENERS].flatMap((opener) => opener.files));
    const gates = files.filter(({ source }) => source.includes('<ReadGateDialog'));
    expect(gates.map(({ name }) => name).filter((name) => !tested.has(name))).toEqual([]);
  });

  it('US-01 R94 says it when a list of a form could not be read, through ChoiceReadNotice', () => {
    expect(findSilentChoices(fin02Files).toSorted()).toEqual(Object.keys(NOT_CHOICES).toSorted());
  });

  it('US-01 R94 has every form with such a list in the table of FIN02_CHOICES', () => {
    const tested = new Set(FIN02_CHOICES.flatMap((row) => row.files));
    const lists = files
      .filter(({ source }) => source.includes('<ChoiceReadNotice'))
      .map(({ name }) => name);
    // "Thử tra" is a panel of the page: `cash-flow-mappings-page.test.tsx`.
    const panel = 'cash-flow-mapping/components/cash-flow-lookup-panel.tsx';
    const own = 'approval/components/read-failure.tsx';
    // TC-05 R20 in `fin02-reads.test.tsx`.
    const payroll = 'payroll-request/components/payroll-request-fields.tsx';
    expect(
      lists.filter((name) => ![panel, own, payroll].includes(name) && !tested.has(name)),
    ).toEqual([]);
  });

  it('US-01 R94 checks a field by refining it, so that every sentence comes at once', () => {
    expect(findGivenUpFields(fin02Files)).toEqual(GIVES_UP);
  });

  it('US-01 R94 says it when a box cuts a long paste', () => {
    expect(findSilentCuts(fin02Files).filter((name) => !CUTS_APART.includes(name))).toEqual([]);
  });

  it('US-01 R94 keeps the dialog of a screen in useOpenDialog', () => {
    expect(findOwnDialogs(files)).toEqual(KEEPS_DIALOG);
  });

  it('US-01 R94 has every such screen in the table of FIN02_DIALOG_SCREENS', () => {
    // Its dialogs are questions, with no form: tests of their own in `fin02-late-saves.test.tsx`.
    const apart = [
      'fiscal-year/components/accounting-period-screen.tsx',
      'voucher-type/use-voucher-type-list-actions.ts',
      // Theirs end in a password, not in "Lưu": `fin01-late-saves.test.tsx`.
      'payroll-request/components/my-payroll-account.tsx',
      'pending-approval/components/pending-approvals.tsx',
      'role/components/company-roles-section.tsx',
    ];
    const tested = new Set([
      ...apart,
      ...[...FIN01_DIALOG_SCREENS, ...FIN02_DIALOG_SCREENS].flatMap((row) => row.files),
    ]);
    const screens = files.filter(({ source }) => /\buseOpenDialog</.test(source));
    expect(screens.map(({ name }) => name).filter((name) => !tested.has(name))).toEqual([]);
  });

  it('US-01 R94 never closes a dialog but through finish once a write is answered', () => {
    expect(findOwnCloses(files).toSorted()).toEqual(Object.keys(CLOSES_APART).toSorted());
  });

  it('US-01 R94 leaves the request of a dialog in that dialog', () => {
    expect(findHeldWrites(files).toSorted()).toEqual(Object.keys(HOLDS_WRITES).toSorted());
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
    expect(findOwnReadRules(file(source.replace('.error', '.isError')))).toEqual([]);
  });

  it.each([
    'const { data, failure } = useKeptRead(useRowsQuery());\nif (!failure) return null;\n<RowDialog />',
    'const rows = useRowsQuery();\nif (!rows.data || !other) return null;\n<Dialog open>',
    'const { data, isPending } = useRowsQuery();\nif (isPending) {\n  return null;\n}\n<Dialog>',
  ])('name a dialog that is silent while it reads: %s', (source) => {
    expect(findSilentGates(file(source))).toEqual(['new.tsx']);
  });

  it.each([
    'const rows = useRowListQuery().data ?? [];',
    'const rows = useRowListQuery();\n(rows.data ?? []).map(toOption)',
    'const people = useOptionsQuery();\n(people.data?.managers ?? []).map(toOption)',
  ])('name a list that is empty when its read failed: %s', (source) => {
    expect(findSilentChoices(file(source))).toEqual(['new.tsx']);
  });

  it('name a schema that gives up on a field', () => {
    expect(findGivenUpFields(file('if (!value) return z.NEVER;'))).toEqual(['new.tsx']);
  });

  it('name a box that cuts a paste without a word', () => {
    const box = '<Input\n  id="code"\n  maxLength={30}\n  onChange={(event) => set(event)}\n/>';
    expect(findSilentCuts(file(box))).toEqual(['new.tsx']);
    expect(findSilentCuts(file(box.replace('<Input', '<LimitedInput')))).toEqual([]);
    expect(findSilentCuts(file('<Input readOnly />\n<LimitedInput maxLength={3} />'))).toEqual([]);
  });

  it.each([
    'const [dialog, setDialog] = useState<TDialog | null>(null);',
    'const [editedRow, setEditedRow] = useState<IRow | null>(null);',
  ])('name a screen that keeps its dialog itself: %s', (source) => {
    expect(findOwnDialogs(file(source))).toEqual(['new.tsx']);
  });

  it('name a screen that closes a dialog on its own', () => {
    const source =
      'const actions = useRowActions(tell);\n<Dialogs onEdited={() => { actions.close(); }} />';
    expect(findOwnCloses(file(source))).toEqual(['new.tsx']);
    expect(findOwnCloses(file(source.replace('close()', 'finishEdit()')))).toEqual([]);
  });

  it('name a screen that holds the request of a dialog', () => {
    const hold = (body: string): ISourceFile[] =>
      file(
        `const opened = useOpenDialog<TDialog>();\n  const remove = useDeleteRowMutation(() => {\n    ${body}\n  });\n`,
      );
    expect(findHeldWrites(hold('if (opened.finish()) select(next);'))).toEqual(['new.tsx']);
    expect(findHeldWrites(hold('if (opened.isClear()) select(next);'))).toEqual([]);
  });

  it('name a form that opens another page', () => {
    const source = 'const leaving = useFormLeave({ isDirty, onClose });\nvoid navigate(path);';
    expect(findOpenersOfPages(file(source))).toEqual(['new.tsx']);
  });

  it('name a blocker of a page', () => {
    expect(findOwnBlockers(file('const blocker = useBlocker(isDirty);'))).toEqual(['new.tsx']);
  });
});
