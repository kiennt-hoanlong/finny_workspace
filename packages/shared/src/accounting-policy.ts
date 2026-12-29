import { EApiErrorCode } from './api-error';

/**
 * FIN-02 UC 4.7: the accounting policies the law lets a company choose, one value per fiscal year
 * (QT-35, Bảng 4.7b, issue #26, #28). The values of `EAccountingPolicyKey` match the Prisma enum
 * `AccountingPolicyKey`.
 */

export const EAccountingPolicyKey = {
  ActualExchangeRate: 'ACTUAL_EXCHANGE_RATE',
  SettlementRate: 'SETTLEMENT_RATE',
  CashCreditRate: 'CASH_CREDIT_RATE',
  GoodsWithoutInvoice: 'GOODS_WITHOUT_INVOICE',
  FixedAssetThreshold: 'FIXED_ASSET_THRESHOLD',
  ToolAllocationMaxMonths: 'TOOL_ALLOCATION_MAX_MONTHS',
  ToolExpenseAtOnce: 'TOOL_EXPENSE_AT_ONCE',
  PrepaidAllocationMethod: 'PREPAID_ALLOCATION_METHOD',
  ToolSaleUnallocated: 'TOOL_SALE_UNALLOCATED',
  ServiceCostFlow: 'SERVICE_COST_FLOW',
  CashFlowMethod: 'CASH_FLOW_METHOD',
} as const;

export type EAccountingPolicyKey = (typeof EAccountingPolicyKey)[keyof typeof EAccountingPolicyKey];

/** Issue #26: how a value is typed. */
export const EPolicyValueKind = {
  /** Whole dong above 0 (dòng 4). */
  Amount: 'AMOUNT',
  /** A whole number of months, 1 to 36 (dòng 5). */
  Months: 'MONTHS',
  /** Free text up to 500 characters. */
  Text: 'TEXT',
} as const;

export type EPolicyValueKind = (typeof EPolicyValueKind)[keyof typeof EPolicyValueKind];

export const POLICY_TEXT_MAX_LENGTH = 500;
/** Dòng 4. A limit of its own: the largest amount of the books changes without it. */
export const POLICY_AMOUNT_MAX_DIGITS = 13;
export const POLICY_LEGAL_BASIS_MAX_LENGTH = 500;
export const POLICY_REASON_MAX_LENGTH = 1000;
export const POLICY_MONTHS_MAX = 36;

/** One choice of Bảng 4.7b: its value by law and the ground for it. */
export interface IPolicyDefinition {
  key: EAccountingPolicyKey;
  valueKind: EPolicyValueKind;
  lawValue: string;
  legalBasis: string;
  /** No "Sửa": dòng 1 (issue #26) and dòng 10 (QT-91 f). */
  isFixed: boolean;
}

/** Bảng 4.7b in screen order: "Hàng về chưa có hóa đơn" after dòng 3 (issue #28). */
export const POLICY_DEFINITIONS: readonly IPolicyDefinition[] = [
  {
    key: EAccountingPolicyKey.ActualExchangeRate,
    valueKind: EPolicyValueKind.Text,
    lawValue: 'Tỷ giá do hệ thống tính từ nguyên tệ và tiền Việt kế toán nhập trên dòng bút toán',
    legalBasis: 'Thông tư 99 Phụ lục II, tài khoản 413 mục 1.2.1',
    isFixed: true,
  },
  {
    key: EAccountingPolicyKey.SettlementRate,
    valueKind: EPolicyValueKind.Text,
    lawValue: 'Đích danh từng khoản',
    legalBasis: 'Tài khoản 413 mục 1.2.2 điểm a',
    isFixed: false,
  },
  {
    key: EAccountingPolicyKey.CashCreditRate,
    valueKind: EPolicyValueKind.Text,
    lawValue: 'Bình quân gia quyền di động',
    legalBasis: 'Tài khoản 413 mục 1.2.2 điểm b',
    isFixed: false,
  },
  {
    key: EAccountingPolicyKey.GoodsWithoutInvoice,
    valueKind: EPolicyValueKind.Text,
    lawValue:
      'Hàng đã nhận chưa có hóa đơn ghi Có 335. Áp cho mọi chi phí, công cụ, tài sản, theo giá chưa thuế',
    legalBasis: 'Thông tư 99, tài khoản 335 mục 1 điểm a',
    isFixed: false,
  },
  {
    key: EAccountingPolicyKey.FixedAssetThreshold,
    valueKind: EPolicyValueKind.Amount,
    lawValue: '30000000',
    legalBasis: 'Thông tư 45/2013/TT-BTC Điều 3',
    isFixed: false,
  },
  {
    key: EAccountingPolicyKey.ToolAllocationMaxMonths,
    valueKind: EPolicyValueKind.Months,
    lawValue: '36',
    legalBasis: 'Nghị định 320/2025/NĐ-CP Điều 10 khoản 6 điểm a',
    isFixed: false,
  },
  {
    key: EAccountingPolicyKey.ToolExpenseAtOnce,
    valueKind: EPolicyValueKind.Text,
    lawValue: 'Khi thời gian sử dụng không quá 12 tháng',
    legalBasis: 'Tài khoản 153 mục 1 điểm d, đ',
    isFixed: false,
  },
  {
    key: EAccountingPolicyKey.PrepaidAllocationMethod,
    valueKind: EPolicyValueKind.Text,
    lawValue: 'Đường thẳng theo thời gian sử dụng',
    legalBasis: 'Tài khoản 242 mục 1 điểm c',
    isFixed: false,
  },
  {
    key: EAccountingPolicyKey.ToolSaleUnallocated,
    valueKind: EPolicyValueKind.Text,
    lawValue: 'Chuyển phần chưa phân bổ về 153 rồi ghi giá vốn 632',
    legalBasis: 'Tài khoản 153 mục 3 điểm d, h',
    isFixed: false,
  },
  {
    key: EAccountingPolicyKey.ServiceCostFlow,
    valueKind: EPolicyValueKind.Text,
    lawValue: '621, 622, 627 về 154 rồi 632',
    legalBasis: 'Tài khoản 154 mục 7; tài khoản 622 mục 1',
    isFixed: false,
  },
  {
    key: EAccountingPolicyKey.CashFlowMethod,
    valueKind: EPolicyValueKind.Text,
    lawValue: 'Trực tiếp',
    legalBasis: 'Mẫu B03, Thông tư 99',
    isFixed: true,
  },
];

const DEFINITIONS_BY_KEY = new Map(POLICY_DEFINITIONS.map((item) => [item.key, item]));

export const isAccountingPolicyKey = (value: string): value is EAccountingPolicyKey =>
  POLICY_DEFINITIONS.some((item) => item.key === value);

export const findPolicyDefinition = (key: EAccountingPolicyKey): IPolicyDefinition => {
  const definition = DEFINITIONS_BY_KEY.get(key);
  if (!definition) {
    throw new Error(`Unknown accounting policy ${key}`);
  }
  return definition;
};

/** Issue #26: text is compared without extra spaces and without case. */
const foldPolicyText = (value: string): string =>
  value.trim().replace(/\s+/g, ' ').toLocaleLowerCase('vi');

/** QT-35 c, e, QT-84 a: whether a value is the one the law sets. */
export const isPolicyValueAtLaw = (key: EAccountingPolicyKey, value: string): boolean => {
  const { valueKind, lawValue } = findPolicyDefinition(key);
  if (valueKind === EPolicyValueKind.Text) {
    return foldPolicyText(value) === foldPolicyText(lawValue);
  }
  return Number(value.trim()) === Number(lawValue);
};

/** A choice of one year, saved or suggested. */
export interface IAccountingPolicyChoice {
  key: EAccountingPolicyKey;
  value: string;
  legalBasis: string;
  regulation: { id: string; documentNo: string; isMissingFile: boolean } | null;
  reason: string | null;
  isFixed: boolean;
  /** QT-36 a: the year is applied and has a posted entry, so every choice of it stays (5b). */
  isLocked: boolean;
  isAtLaw: boolean;
  /** When it was last saved (ISO date-time): the version an edit sends back. `null`: suggested. */
  updatedAt: string | null;
}

/** "Lựa chọn chính sách" of one fiscal year. */
export interface IAccountingPolicyYear {
  fiscalYearId: string;
  year: number;
  /** "Áp dụng cho năm" was pressed: values are saved, otherwise they are suggested (QT-36 f). */
  isApplied: boolean;
  choices: IAccountingPolicyChoice[];
}

/** Lựa chọn bước 4: the edit form. */
export interface IPolicyChoiceInput {
  value: string;
  legalBasis: string;
  regulationId: string | null;
  reason: string | null;
}

/** "Lưu" of one choice of an applied year. */
export interface IUpdatePolicyChoiceInput extends IPolicyChoiceInput {
  /** `updatedAt` of the choice as it was read: one saved since then is kept (2.3 dòng 6). */
  expectedUpdatedAt: string;
}

/** One of the choices on the screen when "Áp dụng cho năm" is pressed. */
export interface IApplyPolicyChoiceInput extends IPolicyChoiceInput {
  key: EAccountingPolicyKey;
}

/**
 * Lựa chọn bước 3: the choices as the screen shows them. One left out, or all of them, keeps what
 * is suggested. A value refused is named `choices.<key>.<field>` in the answer.
 */
export interface IApplyPolicyYearInput {
  choices?: IApplyPolicyChoiceInput[];
}

export interface IPolicyChoiceError {
  field: keyof IPolicyChoiceInput;
  code: EApiErrorCode;
}

const WHOLE_NUMBER = /^\d+$/;

const isBlank = (value: string | null): boolean => (value ?? '').trim().length === 0;

/** Bảng 4.7b: 500 characters, or for an amount (dòng 4) 13 digits. */
export const getPolicyValueMaxLength = (key: EAccountingPolicyKey): number =>
  findPolicyDefinition(key).valueKind === EPolicyValueKind.Amount
    ? POLICY_AMOUNT_MAX_DIGITS
    : POLICY_TEXT_MAX_LENGTH;

/**
 * Not longer than it may be. Issue #26: dòng 4 above 0, dòng 5 from 1 to 36, text not empty (5f,
 * 5g).
 */
const findPolicyValueError = (key: EAccountingPolicyKey, raw: string): EApiErrorCode | null => {
  const { valueKind } = findPolicyDefinition(key);
  const isNumber = WHOLE_NUMBER.test(raw.trim());
  // Zeros in front of a number count for nothing.
  const value =
    valueKind !== EPolicyValueKind.Text && isNumber
      ? raw.trim().replace(/^0+(?=\d)/, '')
      : raw.trim();
  if (
    value.length > POLICY_TEXT_MAX_LENGTH ||
    (isNumber && value.length > getPolicyValueMaxLength(key))
  ) {
    return EApiErrorCode.PolicyValueTooLong;
  }
  if (valueKind === EPolicyValueKind.Text) {
    return value.length === 0 ? EApiErrorCode.FieldRequired : null;
  }
  const number = WHOLE_NUMBER.test(value) ? Number(value) : Number.NaN;
  if (valueKind === EPolicyValueKind.Amount) {
    return number > 0 ? null : EApiErrorCode.PolicyAmountNotPositive;
  }
  return number >= 1 && number <= POLICY_MONTHS_MAX ? null : EApiErrorCode.PolicyMonthsOutOfRange;
};

/**
 * Lựa chọn 5a, 5c, 5e, 5f, 5g, every field at once, for the dialog and for the save. A value by
 * law needs neither a regulation nor a reason (QT-35 c, e); no reason is over 1.000 characters.
 */
export const findPolicyChoiceErrors = (
  key: EAccountingPolicyKey,
  input: IPolicyChoiceInput,
): IPolicyChoiceError[] => {
  const valueError = findPolicyValueError(key, input.value);
  if (valueError) {
    return [{ field: 'value', code: valueError }];
  }
  const errors: IPolicyChoiceError[] = [];
  if (isBlank(input.legalBasis)) {
    errors.push({ field: 'legalBasis', code: EApiErrorCode.PolicyLegalBasisRequired });
  }
  if (!isPolicyValueAtLaw(key, input.value)) {
    if (!input.regulationId) {
      errors.push({ field: 'regulationId', code: EApiErrorCode.PolicyRegulationRequired });
    }
    if (isBlank(input.reason)) {
      errors.push({ field: 'reason', code: EApiErrorCode.PolicyReasonRequired });
    }
  }
  if ((input.reason ?? '').trim().length > POLICY_REASON_MAX_LENGTH) {
    errors.push({ field: 'reason', code: EApiErrorCode.PolicyReasonTooLong });
  }
  return errors;
};

/** What other modules read: a number for dòng 4, 5, the text otherwise. */
export type TPolicyValues = Record<EAccountingPolicyKey, string | number>;
