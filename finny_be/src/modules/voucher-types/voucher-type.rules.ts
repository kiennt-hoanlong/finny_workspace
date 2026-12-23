import {
  DEFAULT_SUGGESTED_PATTERN,
  EApiErrorCode,
  ECatalogStatus,
  ERetentionPeriod,
  EVoucherTypeStatusFilter,
  findNumberingIssues,
  foldSearchText,
  IVoucherTypeInput,
  IVoucherTypeListQuery,
  IVoucherTypeNumberingDefault,
  NUMBERING_DEFAULT_SEQ_LENGTH,
  RETENTION_PERIODS,
} from '@finny/shared';

/** What the checks of an edit read of the type as it is stored. */
export interface IStoredVoucherTypeFacts {
  code: string;
  name: string;
  retention: ERetentionPeriod;
  isCustomForm: boolean;
  isSystem: boolean;
  isUsed: boolean;
  hasDocuments: boolean;
}

export interface IVoucherTypeRefusal {
  code: EApiErrorCode;
  mentions: string[];
}

/** The columns a create or an edit writes (Bảng 4.10a); empty numbering takes QT-43 d. */
export const composeStoredVoucherType = (input: IVoucherTypeInput) => ({
  code: input.code.trim(),
  name: input.name.trim(),
  defaultPrefix: input.defaultPrefix,
  moduleCode: input.moduleCode,
  tt99FormNo: input.tt99FormNo,
  isCustomForm: input.isCustomForm,
  isDirectPosting: input.isDirectPosting,
  defaultResetCycle: input.defaultResetCycle,
  suggestedPattern: input.suggestedPattern ?? DEFAULT_SUGGESTED_PATTERN,
  suggestedSeqLength: input.suggestedSeqLength ?? NUMBERING_DEFAULT_SEQ_LENGTH,
});

/** 3a (QT-43 a): codes are compared trimmed, case aside. */
export const isSameVoucherCode = (a: string, b: string): boolean =>
  a.trim().toLocaleUpperCase('vi') === b.trim().toLocaleUpperCase('vi');

/** QT-02, QT-45 c: a field the stored type no longer lets change. */
const findLockedField = (
  input: IVoucherTypeInput,
  stored: IStoredVoucherTypeFacts,
): string | null => {
  const isCodeChanged = input.code.trim() !== stored.code;
  if ((stored.isUsed || stored.isSystem) && isCodeChanged) {
    return 'code';
  }
  if (stored.isSystem && input.isCustomForm !== stored.isCustomForm) {
    return 'isCustomForm';
  }
  return null;
};

const isShorter = (next: ERetentionPeriod, current: ERetentionPeriod): boolean =>
  RETENTION_PERIODS.indexOf(next) < RETENTION_PERIODS.indexOf(current);

const refuse = (code: EApiErrorCode, mentions: string[] = []): IVoucherTypeRefusal => ({
  code,
  mentions,
});

/**
 * What stops a type from being saved besides 3b: the locked fields, then 3a (`isCodeTaken`, read
 * by the caller), 3g, 3c, 3h (an edit only), 3i and 3d, in the order of the flowchart of UC 4.10.
 */
export const findVoucherTypeRefusal = (
  input: IVoucherTypeInput,
  stored: IStoredVoucherTypeFacts | null,
  isCodeTaken: boolean,
): IVoucherTypeRefusal | null => {
  const locked = stored && findLockedField(input, stored);
  if (locked) {
    return refuse(EApiErrorCode.VoucherTypeFieldLocked, [locked]);
  }
  if (isCodeTaken) {
    return refuse(EApiErrorCode.VoucherTypeCodeTaken, [input.code.trim()]);
  }
  const name = input.name.trim();
  if (name === '') {
    return refuse(EApiErrorCode.VoucherTypeNameRequired);
  }
  const { retention } = input;
  if (retention === null) {
    return refuse(EApiErrorCode.VoucherTypeRetentionRequired);
  }
  if (stored?.hasDocuments && isShorter(retention, stored.retention)) {
    return refuse(EApiErrorCode.VoucherTypeRetentionReduced, [stored.name, stored.retention]);
  }
  if (input.isDirectPosting && retention === ERetentionPeriod.FiveYears) {
    return refuse(EApiErrorCode.VoucherTypeRetentionTooShort, [name]);
  }
  const numbering = composeStoredVoucherType(input);
  const [issue] = findNumberingIssues({
    prefix: input.defaultPrefix ?? '',
    pattern: numbering.suggestedPattern,
    seqLength: numbering.suggestedSeqLength,
    resetCycle: input.defaultResetCycle,
    startNumber: 1,
  });
  if (issue) {
    return refuse(EApiErrorCode.VoucherTypeNumberingInvalid, [
      issue.issue,
      ...(issue.part ? [issue.part] : []),
    ]);
  }
  return null;
};

/** QT-45 c: the warning of 3b is for a custom form turned on, a new type's included. */
export const isTurningCustomFormOn = (next: boolean, stored: boolean | null): boolean =>
  next && stored !== true;

/**
 * 3b (QT-45 b): the mentions of the warning, the number of companies not named first, then the
 * names of those the caller may view; `null` when every active company has a regulation.
 */
export const composeRegulationWarning = (
  lacking: readonly { id: string; name: string }[],
  viewable: ReadonlySet<string>,
): string[] | null => {
  if (lacking.length === 0) {
    return null;
  }
  const named = lacking.filter(({ id }) => viewable.has(id)).map(({ name }) => name);
  return [String(lacking.length - named.length), ...named];
};

/**
 * QT-46 e: the day a rule applies from. Turned on (or created on) it starts today; kept while it
 * stays on; a rule that is off needs none.
 */
export const nextRequiredSince = (
  stored: { attachmentRequired: boolean; requiredSince: string | null } | null,
  attachmentRequired: boolean,
  today: string,
): string | null => {
  if (!attachmentRequired) {
    return null;
  }
  return stored?.attachmentRequired ? stored.requiredSince : today;
};

/** Bước 1: the status (Đang dùng by default), the module and the search of the list. */
export const matchesVoucherTypeQuery = (
  type: { code: string; name: string; moduleCode: string | null; status: ECatalogStatus },
  query: IVoucherTypeListQuery,
): boolean => {
  const status = query.status ?? EVoucherTypeStatusFilter.Active;
  if (status !== EVoucherTypeStatusFilter.All && type.status !== status) {
    return false;
  }
  if (query.moduleCode !== undefined && type.moduleCode !== query.moduleCode) {
    return false;
  }
  const folded = foldSearchText(query.search ?? '');
  return (
    folded === '' ||
    foldSearchText(type.code).includes(folded) ||
    foldSearchText(type.name).includes(folded)
  );
};

/** 3e: the edit changes the suggested numbering (Bảng 4.10a rows 3, 8, 9, 10). */
export const isSuggestionChanged = (
  before: IVoucherTypeNumberingDefault,
  after: IVoucherTypeNumberingDefault,
): boolean =>
  before.defaultPrefix !== after.defaultPrefix ||
  before.defaultResetCycle !== after.defaultResetCycle ||
  before.suggestedPattern !== after.suggestedPattern ||
  before.suggestedSeqLength !== after.suggestedSeqLength;
