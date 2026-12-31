import {
  EBalanceNature,
  ECashSourceKind,
  EControlSettingKey,
  EEntryLineRole,
  EExpenseItemStatus,
  ENumberingChoiceStatus,
  ENumberResetCycle,
  ERegulationTopic,
  isPolicyValueAtLaw,
  POLICY_DEFINITIONS,
} from '@finny/shared';
import { http, HttpResponse } from 'msw';

import { makeAccount } from './account';
import { makeCashFlowMapping } from './cash-flow-mapping';
import {
  cashSourceOptionsFixture,
  makeApprovalRequest,
  makeCashSource,
  makeCurrency,
} from './cash-source';
import { makeDefaultAccount } from './default-account';
import { makeExpenseGroup, makeExpenseItem } from './expense-item';
import {
  makeFiscalYear,
  makeLockPreview,
  makeMonthlyPeriods,
  NO_PERIOD_RIGHTS,
} from './fiscal-year';
import { makeMisaAccount, makeMisaTarget } from './misa-account';
import { bankFixture, hoanLongFixture, mindraFixture } from './msw/fixtures';
import { server } from './msw/server';
import { makeProject, makeProjectDetail, makeProjectFormOptions, makeSubItem } from './project';
import { makeReportLine, makeReportLineAccount } from './report-line';
import { makeSampleEntry } from './sample-entry';
import { makeVoucherType, makeVoucherTypeDetail } from './voucher-type';

import type {
  IAccountingPolicyYear,
  IAccountingRegulation,
  IControlSettings,
  INumberingScreen,
} from '@finny/shared';

const ACCOUNTS = [
  makeAccount({ id: 'a-641', code: '641', name: 'Chi phí bán hàng', parentId: null, level: 1 }),
  makeAccount(),
  makeAccount({
    id: 'a-131',
    code: '131',
    name: 'Phải thu của khách hàng',
    parentId: null,
    balanceNature: EBalanceNature.Both,
  }),
  makeAccount({
    id: 'a-811',
    code: '811',
    name: 'Tài khoản đang khóa',
    parentId: null,
    level: 1,
    postingLocked: true,
    isPostable: false,
  }),
];
export const FIN02_REGULATION: IAccountingRegulation = {
  id: 'qc-1',
  documentNo: '01/2027/QC-HL',
  issuedOn: '2027-01-02',
  appliesFrom: '2027-01-02',
  topic: ERegulationTopic.Account,
  content: 'Mở tài khoản chi tiết 64171',
  signedFile: null,
  isMissingFile: true,
  isReferenced: false,
  isReferencedByPolicy: false,
  unlockedAccountCodes: [],
  updatedAt: '2027-01-12T03:05:00.000Z',
};
export const FIN02_POLICY_YEAR: IAccountingPolicyYear = {
  fiscalYearId: 'fy-2027',
  year: 2027,
  isApplied: true,
  choices: POLICY_DEFINITIONS.map(({ key, lawValue, legalBasis, isFixed }) => ({
    key,
    value: lawValue,
    legalBasis,
    regulation: null,
    reason: null,
    isFixed,
    isLocked: false,
    isAtLaw: isPolicyValueAtLaw(key, lawValue),
    updatedAt: '2027-01-12T03:05:00.000Z',
  })),
};
/** Before "Áp dụng cho năm": the values the law gives, none of them saved yet. */
export const FIN02_UNAPPLIED_YEAR: IAccountingPolicyYear = {
  ...FIN02_POLICY_YEAR,
  isApplied: false,
  choices: FIN02_POLICY_YEAR.choices.map((choice) => ({ ...choice, updatedAt: null })),
};
export const FIN02_SETTINGS: IControlSettings = {
  parameters: [
    { key: EControlSettingKey.PeriodLockDeadlineDay, value: 20, pending: null, updatedAt: null },
  ],
  ceoOptions: [
    { key: EControlSettingKey.ReminderIntervalDays, value: 5, pending: null, updatedAt: null },
  ],
  requiresCeoConfirmation: true,
  canEditCeoOptions: true,
};
export const FIN02_NUMBERING: INumberingScreen = {
  suggestedTypeCount: 0,
  rows: [
    {
      voucherType: { id: 'vt-pt', code: 'PT', name: 'Phiếu thu' },
      rules: [
        {
          id: null,
          prefix: 'PT',
          pattern: '{PREFIX}-{YYYY}-{SEQ}',
          seqLength: 5,
          resetCycle: ENumberResetCycle.Yearly,
          startNumber: 1,
          effectiveFrom: null,
          effectiveTo: null,
          choiceStatus: ENumberingChoiceStatus.Suggested,
          isLocked: false,
          sampleNumber: 'PT-2027-00001',
        },
      ],
      lastIssuedNumber: null,
      lastIssued: null,
    },
  ],
};
const REVENUE_LINE = makeReportLine({ id: 'rl-131', code: '131', accountCount: 1 });

/** What a read of `failReads` was logged under. */
export const FAILED_REQUEST_ID = 'req-fin02';

export const FIN02_PROJECT = makeProjectDetail({ subItems: [makeSubItem()] });
export const FIN02_EXPENSE_ITEM = makeExpenseItem({ status: EExpenseItemStatus.Active });
export const FIN02_YEAR = makeFiscalYear({ id: 'fy-2027', year: 2027 });
export const FIN02_VOUCHER_TYPE = makeVoucherTypeDetail();
export const FIN02_REPORT_LINE = REVENUE_LINE;

/** What each read of FIN-02 answers, by its path after `/api/backend`. */
const ANSWERS = {
  '/accounts': ACCOUNTS,
  '/accounts/:id': ACCOUNTS[0],
  '/accounts/:id/history': { items: [], meta: { page: 1, limit: 50, total: 0, totalPages: 0 } },
  '/accounts/:id/control-raise': { codes: [], otherCompanyCount: 0 },
  '/accounting-regulations': [FIN02_REGULATION],
  '/accounting-regulations/options': [
    {
      id: FIN02_REGULATION.id,
      documentNo: FIN02_REGULATION.documentNo,
      topic: FIN02_REGULATION.topic,
      isMissingFile: true,
    },
  ],
  '/accounting-policies/:id': FIN02_POLICY_YEAR,
  '/control-settings': FIN02_SETTINGS,
  '/approvals': [makeApprovalRequest()],
  '/auth/companies': [hoanLongFixture, mindraFixture],
  '/banks': [bankFixture],
  '/cash-flow-mappings': [makeCashFlowMapping()],
  '/cash-flow-mappings/choices': {
    indicators: [{ id: 'rl-02', code: '02', name: 'Tiền chi trả cho người cung cấp' }],
    sampleEntries: [],
  },
  '/cash-sources': [
    makeCashSource(),
    makeCashSource({
      id: 'cs-tm',
      code: 'TM-HL',
      name: 'Quỹ tiền mặt',
      kind: ECashSourceKind.Cash,
      maxCashBalance: 50_000_000,
      bank: null,
      accountNumber: null,
      branch: null,
      confirmationFile: null,
    }),
  ],
  '/cash-sources/options': cashSourceOptionsFixture,
  '/currencies': [makeCurrency()],
  '/default-accounts': [makeDefaultAccount({ lineRole: EEntryLineRole.Expense })],
  '/expense-items': [makeExpenseGroup(), FIN02_EXPENSE_ITEM],
  '/expense-items/:id': FIN02_EXPENSE_ITEM,
  '/fiscal-years': [FIN02_YEAR],
  '/fiscal-years/defaults': {
    isFirstYear: false,
    year: 2028,
    startDate: '2028-01-01',
    endDate: '2028-12-31',
    canChooseFirstPeriod: true,
  },
  '/fiscal-years/:id': FIN02_YEAR,
  '/fiscal-years/:id/periods': makeMonthlyPeriods(2027).map((period) => ({
    ...period,
    rights: { ...NO_PERIOD_RIGHTS, canLock: true },
  })),
  '/accounting-periods/:id/lock-preview': makeLockPreview('p-2027-01'),
  '/misa-accounts': [
    makeMisaAccount({ code: '1122', name: 'Ngoại tệ', finnyAccount: makeMisaTarget('1122') }),
  ],
  '/numbering-rules': FIN02_NUMBERING,
  '/projects': [makeProject()],
  '/projects/form-options': makeProjectFormOptions(),
  '/projects/:id': FIN02_PROJECT,
  '/report-lines': [REVENUE_LINE],
  '/report-lines/:id/accounts': [makeReportLineAccount()],
  '/sample-entries': [makeSampleEntry()],
  '/sample-entries/next-code': { code: 'NV061' },
  '/voucher-types': [makeVoucherType()],
  '/voucher-types/:id': FIN02_VOUCHER_TYPE,
} as const;

export type TFin02Read = keyof typeof ANSWERS;

/** The backend of every screen of FIN-02: one or two rows on each list, the choices of each form. */
export const serveFin02 = (): void => {
  // The first handler that matches answers: a fixed path goes before the one with a parameter.
  const paths = Object.entries(ANSWERS).toSorted(
    ([a], [b]) => Number(a.includes(':')) - Number(b.includes(':')),
  );
  server.use(
    ...paths.map(([path, answer]) =>
      http.get(`*/api/backend${path}`, () => HttpResponse.json(answer)),
    ),
  );
};

/** The answers of these reads, by path after `/api/backend`, until the test says otherwise. */
export const answerReads = (answers: Record<string, object>): void =>
  server.use(
    ...Object.entries(answers).map(([path, answer]) =>
      http.get(`*/api/backend${path}`, () => HttpResponse.json(answer)),
    ),
  );

/** From now on these reads fail: with `status`, or with no answer at all. */
export const failReads = (paths: string[], status: number | 'offline' = 500): void =>
  server.use(
    ...paths.map((path) =>
      http.get(`*/api/backend${path}`, () =>
        status === 'offline'
          ? HttpResponse.error()
          : HttpResponse.json({ message: 'refused', requestId: FAILED_REQUEST_ID }, { status }),
      ),
    ),
  );

/** `failReads` of the reads of FIN-02. */
export const failFin02 = (reads: TFin02Read[], status: number | 'offline' = 500): void =>
  failReads(reads, status);

/**
 * Holds these reads back as a slow server does, until the function it gives is called: they then
 * answer as said here, or fail with a status.
 */
export const holdReads = (
  answers: Record<string, object | undefined>,
): ((status?: number) => void) => {
  const { promise, resolve } = Promise.withResolvers<number>();
  server.use(
    ...Object.entries(answers).map(([path, answer]) =>
      http.get(`*/api/backend${path}`, async () => {
        const status = await promise;
        return status === 200
          ? HttpResponse.json(answer)
          : HttpResponse.json({ message: 'refused' }, { status });
      }),
    ),
  );
  return (status = 200) => resolve(status);
};

/** `holdReads` of the reads of FIN-02, which then answer as `serveFin02` does. */
export const holdFin02 = (reads: TFin02Read[]): ((status?: number) => void) =>
  holdReads(Object.fromEntries(reads.map((path) => [path, ANSWERS[path]])));

/** Holds every write back as a slow server does; the function it gives answers them all. */
export const holdWrites = (): ((body: object | null, status?: number) => void) => {
  const { promise, resolve } = Promise.withResolvers<{ body: object | null; status: number }>();
  server.use(
    http.all('*/api/backend/*', async ({ request }) => {
      if (request.method === 'GET') return undefined;
      // Asks where the lines being typed go: saves nothing.
      if (request.url.endsWith('/cash-flow-preview')) return HttpResponse.json([]);
      const { body, status } = await promise;
      return body ? HttpResponse.json(body, { status }) : new HttpResponse(null, { status: 204 });
    }),
  );
  return (body, status = 200) => resolve({ body, status });
};
