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
import { makeFiscalYear, makeMonthlyPeriods } from './fiscal-year';
import { makeMisaAccount, makeMisaTarget } from './misa-account';
import { hoanLongFixture, mindraFixture } from './msw/fixtures';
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
];
const REGULATION: IAccountingRegulation = {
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
const SETTINGS: IControlSettings = {
  parameters: [
    { key: EControlSettingKey.PeriodLockDeadlineDay, value: 20, pending: null, updatedAt: null },
  ],
  ceoOptions: [
    { key: EControlSettingKey.ReminderIntervalDays, value: 5, pending: null, updatedAt: null },
  ],
  requiresCeoConfirmation: true,
  canEditCeoOptions: true,
};
const NUMBERING: INumberingScreen = {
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

/** What a read of `failFin02` was logged under. */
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
  '/accounting-regulations': [REGULATION],
  '/accounting-regulations/options': [],
  '/accounting-policies/:id': FIN02_POLICY_YEAR,
  '/control-settings': SETTINGS,
  '/approvals': [makeApprovalRequest()],
  '/auth/companies': [hoanLongFixture, mindraFixture],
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
  '/fiscal-years/:id/periods': makeMonthlyPeriods(2027),
  '/misa-accounts': [
    makeMisaAccount({ code: '1122', name: 'Ngoại tệ', finnyAccount: makeMisaTarget('1122') }),
  ],
  '/numbering-rules': NUMBERING,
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

/** From now on these reads fail: with `status`, or with no answer at all. */
export const failFin02 = (reads: TFin02Read[], status: number | 'offline' = 500): void =>
  server.use(
    ...reads.map((path) =>
      http.get(`*/api/backend${path}`, () =>
        status === 'offline'
          ? HttpResponse.error()
          : HttpResponse.json({ message: 'refused', requestId: FAILED_REQUEST_ID }, { status }),
      ),
    ),
  );
