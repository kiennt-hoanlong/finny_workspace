import {
  EPartnerImportColumn,
  EPartnerImportRowReason,
  EPartnerImportSource,
  EPartnerImportStatus,
  parseWaitingPartnerImportFlag,
  PARTNER_CODE_MAX_LENGTH,
  PARTNER_CREDIT_DAYS_MAX,
  PARTNER_GROUPS_MAX,
  PARTNER_IMPORT_MAX_ROWS,
} from '@finny/shared';

import { formatVnDateTime } from '@/lib';
import { formatVnNumber } from '@mindra-ui';

import {
  getPartnerImportColumnLabelKey,
  getPartnerImportColumnMaxLength,
  PARTNER_IMPORT_MAX_FILE_MEGABYTES,
  toMegabytes,
} from './import-columns';
import { isPartnerImportRunning } from './queries';
import { getCreditDaysMessage, PAYABLE_DAYS, RECEIVABLE_DAYS } from './schemas';

import type {
  IPartnerDuplicateSuggestion,
  IPartnerImport,
  IPartnerImportAccountNote,
  IPartnerImportPendingRow,
  IPartnerImportRow,
  TPartnerImportRef,
} from '@finny/shared';
import type { TFunction } from 'i18next';

import type { TPartnerImportFileFailure } from './import-file';

/** `t` of `useTranslation('partner')`. */
type TTranslate = TFunction<'partner'>;

/** What an import read: the file of an upload, or the outside system of a sync run. */
export const getPartnerImportName = ({
  source,
  fileName,
  externalSystem,
}: Pick<IPartnerImport, 'source' | 'fileName' | 'externalSystem'>): string =>
  (source === EPartnerImportSource.Excel ? fileName : externalSystem) ?? '';

/** How many rows an import has, and how many of them ended with each result. */
type TPartnerImportCount =
  'totalRows' | 'importedCount' | 'errorCount' | 'skippedCount' | 'pendingCount';

/**
 * A count in the list of imports (design 4.6, step 24): "—" while the import runs, as rows are still
 * to be read. How many it has is known from the start.
 */
export const formatPartnerImportCount = (
  run: IPartnerImport,
  count: TPartnerImportCount,
  t: TTranslate,
): string =>
  count !== 'totalRows' && isPartnerImportRunning(run)
    ? t('companySetting.none')
    : formatVnNumber(run[count], 0);

/**
 * The limits of a file, for the sentences that name them. The type is left to inference: `t`
 * takes an object type as the values of a sentence, not an interface.
 */
export const getPartnerImportLimits = () => ({
  rows: formatVnNumber(PARTNER_IMPORT_MAX_ROWS, 0),
  megabytes: PARTNER_IMPORT_MAX_FILE_MEGABYTES,
  codeMax: PARTNER_CODE_MAX_LENGTH,
  creditDaysMax: PARTNER_CREDIT_DAYS_MAX,
  groupsMax: PARTNER_GROUPS_MAX,
});

/**
 * "Tải tệp lỗi": an upload that has finished with rows to correct, in error or never reached by
 * a failed import. A sync run is corrected in the other system (UC 4.6, sync, 3), and the file
 * of an import still running would miss the rows it has not read yet.
 */
export const hasPartnerImportErrorFile = (
  run: Pick<IPartnerImport, 'source' | 'status' | 'errorCount'>,
): boolean =>
  run.source === EPartnerImportSource.Excel &&
  !isPartnerImportRunning(run) &&
  (run.errorCount > 0 || run.status === EPartnerImportStatus.Failed);

/**
 * Whether the import left rows to look at: in error, skipped or awaiting a choice. One that wrote every
 * row has none, so neither their list nor its filter shows (Figma 3466:563650). A failed one keeps
 * both: it counts the rows it read, and never read the others.
 */
export const hasPartnerImportRowsLeft = ({
  status,
  errorCount,
  skippedCount,
  pendingCount,
}: Pick<IPartnerImport, 'status' | 'errorCount' | 'skippedCount' | 'pendingCount'>): boolean =>
  status !== EPartnerImportStatus.Completed || errorCount + skippedCount + pendingCount > 0;

/** "6" or "5,3". Rounded up: a file just over the limit does not read as the limit itself. */
const formatMegabytes = (bytes: number): string =>
  formatVnNumber(Math.ceil(toMegabytes(bytes) * 10) / 10, 1, 0);

/** Why a file was not sent (UC 4.6, 2a to 2c), naming what in the file is the cause. */
export const formatPartnerImportFileProblem = (
  failure: TPartnerImportFileFailure,
  t: TTranslate,
): string => {
  if (failure.problem === 'wrongType')
    return t('import.upload.problem.wrongType', { name: failure.fileName });
  if (failure.problem === 'tooManyRows') {
    return t('import.upload.problem.tooManyRows', {
      rows: formatVnNumber(failure.rows, 0),
      max: formatVnNumber(PARTNER_IMPORT_MAX_ROWS, 0),
    });
  }
  if (failure.problem === 'tooHeavy') {
    return t('import.upload.problem.tooHeavy', {
      megabytes: formatMegabytes(failure.bytes),
      max: PARTNER_IMPORT_MAX_FILE_MEGABYTES,
    });
  }
  if (failure.problem === 'numberCell') {
    return t('import.upload.problem.numberCell', {
      cell: failure.cell,
      column: t(getPartnerImportColumnLabelKey(failure.column)),
    });
  }
  if (failure.problem === 'formulaCell') {
    return t('import.upload.problem.formulaCell', { cell: failure.cell });
  }
  if (failure.problem === 'errorCell') {
    return t('import.upload.problem.errorCell', { cell: failure.cell, error: failure.error });
  }
  return t(`import.upload.problem.${failure.problem}`, getPartnerImportLimits());
};

/** The columns that take a value of a list: one is chosen, not typed (MSG-CHUNG-15). */
const isPickedColumn = (column: EPartnerImportColumn | null): boolean =>
  column === EPartnerImportColumn.Kind || column === EPartnerImportColumn.BankShortName;

/** The columns whose wrong values all read the same: as the form words them, or UC 4.6 step 1. */
const INVALID_VALUE_TEXTS: Partial<Record<EPartnerImportColumn, string>> = {
  [EPartnerImportColumn.Code]: 'form.error.codeFormat',
  [EPartnerImportColumn.Kind]: 'import.rows.invalid.kind',
  [EPartnerImportColumn.IsForeign]: 'import.rows.invalid.flag',
  [EPartnerImportColumn.IsCustomer]: 'import.rows.invalid.flag',
  [EPartnerImportColumn.IsSupplier]: 'import.rows.invalid.flag',
  [EPartnerImportColumn.Email]: 'common:validation.email',
  [EPartnerImportColumn.IdentityNo]: 'form.error.identityNoFormat',
};

/**
 * The sentence for a value its column cannot take. A number of days is read again to tell one
 * below zero from one with a fraction (UC 4.2 5d). Without a sentence of its own, the column is
 * named and the guide sheet says the rest.
 */
const getInvalidValueTextKey = (
  column: EPartnerImportColumn | null,
  cells: IPartnerImportRow['cells'],
): string => {
  const anyText = `import.rows.reason.${EPartnerImportRowReason.InvalidValue}`;
  if (!column) return anyText;
  const text = cells[column]?.trim() ?? '';
  if (column === EPartnerImportColumn.ReceivableCreditDays)
    return getCreditDaysMessage(text, RECEIVABLE_DAYS) ?? anyText;
  if (column === EPartnerImportColumn.PayableCreditDays)
    return getCreditDaysMessage(text, PAYABLE_DAYS) ?? anyText;
  return INVALID_VALUE_TEXTS[column] ?? anyText;
};

/**
 * Why a row was not imported, as the sentence the use case gives (UC 4.6 step 4). A row a failed
 * import never reached has no reason of its own and says so.
 */
export const formatPartnerImportReason = (
  { result, reason, cells }: Pick<IPartnerImportRow, 'result' | 'reason' | 'cells'>,
  t: TTranslate,
): string => {
  if (!reason) return result ? '' : t('import.rows.reason.NOT_PROCESSED');
  const column = reason.column ? t(getPartnerImportColumnLabelKey(reason.column)) : '';
  const maxLength = reason.column ? getPartnerImportColumnMaxLength(reason.column) : undefined;
  // "Tên viết tắt dài quá 100 ký tự": the limit tells what to cut the cell to.
  if (reason.code === EPartnerImportRowReason.TooLong && maxLength)
    return t('import.rows.tooLong', { column, max: formatVnNumber(maxLength, 0) });
  if (reason.code === EPartnerImportRowReason.Required && isPickedColumn(reason.column))
    return t('import.rows.notPicked', { column });
  if (reason.code === EPartnerImportRowReason.InvalidValue)
    return t(getInvalidValueTextKey(reason.column, cells), {
      column,
      max: PARTNER_CREDIT_DAYS_MAX,
    });
  return t(`import.rows.reason.${reason.code}`, {
    column,
    value: reason.value ?? '',
    ...getPartnerImportLimits(),
  });
};

/** Why the partner of a row was added without its bank account, and what to do (QT-28 d). */
export const formatPartnerImportAccountNote = (
  { fault, column }: IPartnerImportAccountNote,
  t: TTranslate,
): string =>
  t(`import.accountNotes.fault.${fault}`, {
    column: t(getPartnerImportColumnLabelKey(column)),
    max: formatVnNumber(getPartnerImportColumnMaxLength(column) ?? 0, 0),
  });

/**
 * The partner a row looks like, e.g. "DT00125 Công ty TNHH Vật tư Minh An". When the row looks
 * like several, the first is named and the others are counted.
 */
export const formatPartnerImportSuggestions = (
  suggestions: Pick<IPartnerDuplicateSuggestion, 'partner'>[],
  t: TTranslate,
): string => {
  const [first, ...others] = suggestions;
  if (!first) return '';
  const partner = `${first.partner.code} ${first.partner.name}`;
  return others.length > 0
    ? t('import.rows.suggestionMore', { partner, more: others.length })
    : partner;
};

/** A row on a phone: "Dòng 4 · DT00125 Minh An", leaving out what the file did not give. */
export const formatPartnerImportRowTitle = (
  { rowNumber, cells }: Pick<IPartnerImportRow, 'rowNumber' | 'cells'>,
  t: TTranslate,
): string => {
  const partner = [cells.code, cells.name].filter(Boolean).join(' ');
  return [t('import.rows.item', { row: rowNumber }), partner].filter(Boolean).join(' · ');
};

/**
 * The heading of a row waiting for a choice (design 4.6, step 4): "Dòng 5, lượt nhập
 * DanhBaDoiTac.xlsx (Excel, 05/01/2027 09:00)", or "lượt đồng bộ Lark" for a sync run.
 */
export const formatPartnerImportPendingTitle = (
  rowNumber: number,
  run: TPartnerImportRef,
  t: TTranslate,
): string =>
  t(`import.pending.title.${run.source}`, {
    row: rowNumber,
    name: getPartnerImportName(run),
    source: t(`import.source.${run.source}`),
    time: formatVnDateTime(new Date(run.createdAt)),
  });

/**
 * "Mã trong tệp DT00131 · Nhà cung cấp" (design 4.6, step 4): the code the row carries, in the
 * file or in the other system of a sync run, and the roles the file gave it.
 */
export const formatPartnerImportPendingMeta = (
  { cells, import: run }: Pick<IPartnerImportPendingRow, 'cells' | 'import'>,
  t: TTranslate,
): string => {
  const code = cells.code
    ? t(`import.pending.codeInFile.${run.source}`, {
        code: cells.code,
        name: run.externalSystem ?? '',
      })
    : '';
  const roles = [
    parseWaitingPartnerImportFlag(cells.isCustomer) ? t('role.customer') : '',
    parseWaitingPartnerImportFlag(cells.isSupplier) ? t('role.supplier') : '',
  ].filter(Boolean);
  return [code, roles.join(', ')].filter(Boolean).join(' · ');
};
