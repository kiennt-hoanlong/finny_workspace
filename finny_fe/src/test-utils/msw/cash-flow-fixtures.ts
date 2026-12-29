import {
  CASH_FLOW_LINES_PAGE_SIZE,
  EApiErrorCode,
  ECashFlowAssignmentBasis,
  ECashFlowClassification,
  ECashFlowDirection,
  ECashFlowIndicatorSource,
  ECashFlowSkipReason,
  ECompanyRole,
} from '@finny/shared';

import type {
  IApiErrorResponse,
  IBulkAssignCashFlowInput,
  IBulkAssignCashFlowResult,
  ICashFlowLineDetail,
  ICashFlowLineListMeta,
  ICashFlowLineView,
  ICodedRef,
  ISplitCashFlowLineInput,
  IUserRef,
  TCashFlowPeriod,
} from '@finny/shared';

const chiefAccountant: IUserRef = { id: 'u-ktt', name: 'Lê Minh Châu' };

const january: TCashFlowPeriod = {
  id: 'ap-2027-01',
  startDate: '2027-01-01',
  endDate: '2027-01-31',
  isLocked: false,
};

const december: TCashFlowPeriod = {
  id: 'ap-2026-12',
  startDate: '2026-12-01',
  endDate: '2026-12-31',
  isLocked: true,
};

const bankAccount: ICodedRef = { id: 'acc-1121', code: '1121', name: 'Tiền gửi ngân hàng VND' };
/** "1121 VCB-HL" in the column "Tài khoản tiền". */
const vcbHoanLong: ICodedRef = { id: 'fs-vcb-hl', code: 'VCB-HL', name: 'Vietcombank Hoàn Long' };

/** The indicators of `accountingLookupsFixture.cashFlowIndicators`, as a row names them. */
export const cashFlowIndicatorFixtures = {
  supplierPaid: { id: 'cfi-02', code: '02', name: 'Tiền chi trả cho người cung cấp' },
  otherReceived: { id: 'cfi-06', code: '06', name: 'Tiền thu khác từ hoạt động kinh doanh' },
  otherPaid: { id: 'cfi-07', code: '07', name: 'Tiền chi khác cho hoạt động kinh doanh' },
  assetSold: { id: 'cfi-22', code: '22', name: 'Tiền thu từ thanh lý, nhượng bán TSCĐ' },
  loanRepaid: { id: 'cfi-34', code: '34', name: 'Tiền trả nợ gốc vay' },
} satisfies Record<string, ICodedRef>;

const row = (
  entryNo: number,
  overrides: Partial<ICashFlowLineView> &
    Pick<ICashFlowLineView, 'amount' | 'direction' | 'contraAccountText'>,
): ICashFlowLineView => ({
  id: `cfl-2027-${String(entryNo).padStart(5, '0')}`,
  version: 1,
  postingDate: '2027-01-20',
  entry: {
    id: `je-2027-${String(entryNo).padStart(5, '0')}`,
    entryNumber: `BT-2027-${String(entryNo).padStart(5, '0')}`,
    documentNumber: null,
  },
  description: null,
  cashAccount: bankAccount,
  cashSource: vcbHoanLong,
  classification: ECashFlowClassification.Classified,
  indicator: null,
  source: ECashFlowIndicatorSource.Auto,
  isInternal: false,
  period: january,
  canEdit: true,
  payrollMasked: false,
  ...overrides,
});

/** UC 4.14, K1: the one line no mapping matched, in the yellow callout. */
export const unclassifiedCashFlowLineFixture = row(14, {
  postingDate: '2027-01-18',
  description: 'Mua chứng khoán kinh doanh',
  contraAccountText: '121',
  direction: ECashFlowDirection.Out,
  amount: 5_000_000,
  classification: ECashFlowClassification.Unclassified,
});

/** K2: paid to a supplier, part of it in fact a loan repaid: the line the split is made on. */
export const supplierCashFlowLineFixture = row(16, {
  description: 'Thanh toán công nợ nhà cung cấp',
  contraAccountText: '331',
  direction: ECashFlowDirection.Out,
  amount: 20_000_000,
  indicator: cashFlowIndicatorFixtures.supplierPaid,
});

/** P6-T05-S8: an asset sold, 1121 / 711, moved by hand from 06 to 22. */
export const assetSaleCashFlowLineFixture = row(18, {
  description: 'Thu tiền thanh lý xe ô tô',
  contraAccountText: '711',
  direction: ECashFlowDirection.In,
  amount: 50_000_000,
  indicator: cashFlowIndicatorFixtures.assetSold,
  source: ECashFlowIndicatorSource.Accountant,
});

/** P6-T05-S9: paid to DT00001, a company of the group: "Nội bộ". */
export const internalCashFlowLineFixture = row(19, {
  description: 'Thanh toán phí dịch vụ cho DT00001',
  contraAccountText: '331',
  direction: ECashFlowDirection.Out,
  amount: 15_000_000,
  indicator: cashFlowIndicatorFixtures.supplierPaid,
  isInternal: true,
});

const pageMeta: ICashFlowLineListMeta = {
  page: 1,
  limit: CASH_FLOW_LINES_PAGE_SIZE,
  total: 4,
  totalPages: 1,
  unclassified: { count: 1, amount: unclassifiedCashFlowLineFixture.amount },
  unclassifiedByPeriod: [
    { period: january, count: 1, amount: unclassifiedCashFlowLineFixture.amount },
  ],
};

/** Route 6.1, January 2027: one line still to classify (5.000.000). */
export const cashFlowLinePageFixture = {
  items: [
    unclassifiedCashFlowLineFixture,
    supplierCashFlowLineFixture,
    assetSaleCashFlowLineFixture,
    internalCashFlowLineFixture,
  ],
  meta: pageMeta,
} satisfies { items: ICashFlowLineView[]; meta: ICashFlowLineListMeta };

/** Route 6.5 for BT-2027-00016: chosen by the mapping of 331, never split. */
export const cashFlowLineDetailFixture: ICashFlowLineDetail = {
  ...supplierCashFlowLineFixture,
  assignment: {
    classification: ECashFlowClassification.Classified,
    indicator: cashFlowIndicatorFixtures.supplierPaid,
    basis: ECashFlowAssignmentBasis.Mapping,
    mappingLabels: ['331 – Phải trả cho người bán'],
  },
  editedBy: null,
  editedAt: null,
  editReason: null,
  group: {
    amount: supplierCashFlowLineFixture.amount,
    parts: [
      {
        id: supplierCashFlowLineFixture.id,
        version: supplierCashFlowLineFixture.version,
        partNo: 1,
        amount: supplierCashFlowLineFixture.amount,
        classification: ECashFlowClassification.Classified,
        indicator: cashFlowIndicatorFixtures.supplierPaid,
      },
    ],
  },
};

/** Route 6.5 for the asset sold: the mapping of 711 chose 06; the chief accountant chose 22. */
export const editedCashFlowLineDetailFixture: ICashFlowLineDetail = {
  ...assetSaleCashFlowLineFixture,
  assignment: {
    classification: ECashFlowClassification.Classified,
    indicator: cashFlowIndicatorFixtures.otherReceived,
    basis: ECashFlowAssignmentBasis.Mapping,
    mappingLabels: ['711 – Thu nhập khác'],
  },
  editedBy: chiefAccountant,
  editedAt: '2027-01-22T07:30:00.000Z',
  editReason: 'Thu từ thanh lý tài sản cố định',
  group: {
    amount: assetSaleCashFlowLineFixture.amount,
    parts: [
      {
        id: assetSaleCashFlowLineFixture.id,
        version: assetSaleCashFlowLineFixture.version,
        partNo: 1,
        amount: assetSaleCashFlowLineFixture.amount,
        classification: ECashFlowClassification.Classified,
        indicator: cashFlowIndicatorFixtures.assetSold,
      },
    ],
  },
};

/** Route 6.5 for BT-2027-00014: no mapping matched it. */
export const unclassifiedCashFlowLineDetailFixture: ICashFlowLineDetail = {
  ...cashFlowLineDetailFixture,
  ...unclassifiedCashFlowLineFixture,
  assignment: {
    classification: ECashFlowClassification.Unclassified,
    indicator: null,
    basis: ECashFlowAssignmentBasis.NoMatch,
    mappingLabels: [],
  },
  group: {
    amount: unclassifiedCashFlowLineFixture.amount,
    parts: [
      {
        id: unclassifiedCashFlowLineFixture.id,
        version: unclassifiedCashFlowLineFixture.version,
        partNo: 1,
        amount: unclassifiedCashFlowLineFixture.amount,
        classification: ECashFlowClassification.Unclassified,
        indicator: null,
      },
    ],
  },
};

/** Route 6.2: the unclassified line set to 07 by the chief accountant. */
export const updatedCashFlowLineFixture: ICashFlowLineView = {
  ...unclassifiedCashFlowLineFixture,
  version: 2,
  classification: ECashFlowClassification.Classified,
  indicator: cashFlowIndicatorFixtures.otherPaid,
  source: ECashFlowIndicatorSource.Accountant,
};

const splitReason = 'Một phần là trả nợ gốc vay theo khế ước';

/** UC 4.14, K2: 20.000.000 split into 12.000.000 on 02 and 8.000.000 on 34. */
export const splitCashFlowLineInputFixture: ISplitCashFlowLineInput = {
  current: [{ id: supplierCashFlowLineFixture.id, version: supplierCashFlowLineFixture.version }],
  parts: [
    {
      classification: ECashFlowClassification.Classified,
      indicatorId: cashFlowIndicatorFixtures.supplierPaid.id,
      amount: 12_000_000,
    },
    {
      classification: ECashFlowClassification.Classified,
      indicatorId: cashFlowIndicatorFixtures.loanRepaid.id,
      amount: 8_000_000,
    },
  ],
  reason: splitReason,
};

/** Route 6.3: the rows of the two parts. */
export const splitCashFlowLinesFixture: ICashFlowLineView[] = [
  {
    ...supplierCashFlowLineFixture,
    id: 'cfl-2027-00016-1',
    amount: 12_000_000,
    source: ECashFlowIndicatorSource.Accountant,
  },
  {
    ...supplierCashFlowLineFixture,
    id: 'cfl-2027-00016-2',
    amount: 8_000_000,
    indicator: cashFlowIndicatorFixtures.loanRepaid,
    source: ECashFlowIndicatorSource.Accountant,
  },
];

/** Route 6.5 for BT-2027-00016 once it was split: 12.000.000 on 02 and 8.000.000 on 34. */
export const splitCashFlowLineDetailFixture: ICashFlowLineDetail = {
  ...cashFlowLineDetailFixture,
  id: 'cfl-2027-00016-1',
  amount: 12_000_000,
  source: ECashFlowIndicatorSource.Accountant,
  editedBy: chiefAccountant,
  editedAt: '2027-01-22T07:30:00.000Z',
  editReason: splitReason,
  group: {
    amount: supplierCashFlowLineFixture.amount,
    parts: [
      {
        id: 'cfl-2027-00016-1',
        version: 1,
        partNo: 1,
        amount: 12_000_000,
        classification: ECashFlowClassification.Classified,
        indicator: cashFlowIndicatorFixtures.supplierPaid,
      },
      {
        id: 'cfl-2027-00016-2',
        version: 1,
        partNo: 2,
        amount: 8_000_000,
        classification: ECashFlowClassification.Classified,
        indicator: cashFlowIndicatorFixtures.loanRepaid,
      },
    ],
  },
};

/** The line of 12/2026, ticked along with four of January. */
const lockedLine = { id: 'cfl-2026-00110', version: 1 };

/** UC 4.14, K3: five rows ticked for 07, one of them in the locked 12/2026. */
export const bulkAssignCashFlowInputFixture: IBulkAssignCashFlowInput = {
  classification: ECashFlowClassification.Classified,
  indicatorId: cashFlowIndicatorFixtures.otherPaid.id,
  items: [
    { id: 'cfl-2027-00020', version: 1 },
    { id: 'cfl-2027-00021', version: 1 },
    { id: 'cfl-2027-00022', version: 1 },
    { id: 'cfl-2027-00023', version: 1 },
    lockedLine,
  ],
  reason: null,
};

/** Route 6.4: four changed, BT-2026-00110 left as it was. */
export const bulkAssignCashFlowResultFixture: IBulkAssignCashFlowResult = {
  updated: bulkAssignCashFlowInputFixture.items
    .filter(({ id }) => id !== lockedLine.id)
    .map(({ id }) => ({ id, version: 2 })),
  skipped: [
    {
      id: lockedLine.id,
      reason: ECashFlowSkipReason.PeriodLocked,
      entryNumber: 'BT-2026-00110',
      period: december,
      changedByYou: false,
    },
  ],
};

interface IRefusalFixture {
  status: number;
  body: Pick<IApiErrorResponse, 'code' | 'mentions'>;
}

/**
 * Each refusal of routes 6.2 to 6.5 as the backend sends it. A test answers the route with it:
 * `HttpResponse.json(body, { status })`. The statuses stand in until the backend fixes them (chốt 8).
 */
export const cashFlowRefusalFixtures = {
  /** 6.3, UC 4.14 4a: the parts add up to 18.000.000, not 20.000.000. */
  splitMismatch: {
    status: 422,
    body: { code: EApiErrorCode.CashFlowSplitMismatch, mentions: ['18000000', '20000000'] },
  },
  /** 6.2, 6.3, UC 4.14 4b: "20" adds others up. */
  indicatorIsTotal: {
    status: 422,
    body: { code: EApiErrorCode.CashFlowIndicatorIsTotal, mentions: ['20'] },
  },
  /** 6.2, 6.3: January was locked after the page was read. */
  periodLocked: { status: 409, body: { code: EApiErrorCode.PeriodLocked, mentions: ['2027-01'] } },
  /** 6.2, 6.3, UC 4.14 4c: the indicator of BT-2027-00016 changed since the box read it. */
  lineStale: {
    status: 409,
    body: {
      code: EApiErrorCode.CashFlowLineStale,
      mentions: [
        'BT-2027-00016',
        chiefAccountant.name,
        ECompanyRole.ChiefAccountant,
        '2027-01-12T03:05:00.000Z',
      ],
    },
  },
  /** The same, changed by the user in another tab of the browser. */
  lineChangedByYou: {
    status: 409,
    body: {
      code: EApiErrorCode.CashFlowLineChangedByYou,
      mentions: ['BT-2027-00016', '2027-01-12T03:05:00.000Z'],
    },
  },
  /** The entry of BT-2027-00016 was amended since: its cash lines were made anew. */
  entryChanged: {
    status: 409,
    body: {
      code: EApiErrorCode.JournalEntryChanged,
      mentions: [
        'BT-2027-00016',
        chiefAccountant.name,
        ECompanyRole.ChiefAccountant,
        '2027-01-12T03:05:00.000Z',
      ],
    },
  },
  entryChangedByYou: {
    status: 409,
    body: {
      code: EApiErrorCode.JournalEntryChangedByYou,
      mentions: ['BT-2027-00016', '2027-01-12T03:05:00.000Z'],
    },
  },
  lineNotFound: { status: 404, body: { code: EApiErrorCode.CashFlowLineNotFound } },
  entryNotPosted: { status: 409, body: { code: EApiErrorCode.CashFlowEntryNotPosted } },
  entryIsReversal: { status: 409, body: { code: EApiErrorCode.CashFlowEntryIsReversal } },
} satisfies Record<string, IRefusalFixture>;
