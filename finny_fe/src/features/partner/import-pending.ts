import { EApiErrorCode, EPartnerImportRowAction, EPartnerImportRowResult } from '@finny/shared';

import { hasErrorCode, pickMentionValues } from '@/lib';

import { formatUsedPartner } from './format';
import {
  formatPartnerImportPendingTitle,
  formatPartnerImportReason,
  getPartnerImportName,
} from './import-format';
import { getCommonErrorText } from './partner-error-text';

import type {
  IPartnerImport,
  IPartnerImportPendingRow,
  IResolvedPartnerImportRow,
  TPartnerImportRef,
  TResolvePartnerImportRowInput,
} from '@finny/shared';
import type { TFunction } from 'i18next';

/** The choice made for a row waiting for one. */
export interface IPartnerImportChoice {
  row: IPartnerImportPendingRow;
  input: TResolvePartnerImportRowInput;
}

/** A choice saved, kept as data: its words are made at each render, so they follow the language. */
export interface IPartnerImportDecided {
  row: IResolvedPartnerImportRow;
  /** The import of the row: rows of several imports wait together, under the same numbers. */
  run: TPartnerImportRef;
  action: EPartnerImportRowAction;
}

/** What became of a row once its choice was saved. */
export interface IPartnerImportDecision {
  text: string;
  /** What else came of it: the merge suggestions left for an accountant (QT-22 f). */
  more?: string;
  /**
   * `success` is told in the corner of the screen. `warning`: "Không phải, thêm đối tác mới" added
   * no partner; that is told above the cards, where the reason stays.
   */
  tone: 'success' | 'warning';
}

/** What a choice saved did, in the words of UC 4.6 step 6. */
const describeDone = (
  { row, run, action }: IPartnerImportDecided,
  t: TFunction<'partner'>,
): string => {
  const code = row.partner?.code ?? '';
  if (action === EPartnerImportRowAction.UseExisting) {
    const { savedAlias, savedOldCode } = row;
    return formatUsedPartner({ code, savedAlias, savedOldCode }, t);
  }
  return t(`import.pending.done.${action}.${run.source}`, {
    code,
    row: row.rowNumber,
    name: getPartnerImportName(run),
  });
};

/**
 * The outcome of a choice saved (UC 4.6 step 6): the partner and the row, or what the partner used
 * keeps of the row (QT-22 b). "Không phải, thêm đối tác mới" checks the row again first, as the
 * directory may have changed since the import: the row can then end in Error with its reason, such
 * as a group stopped meanwhile, and no partner added.
 */
export const getPartnerImportDecision = (
  decided: IPartnerImportDecided,
  t: TFunction<'partner'>,
): IPartnerImportDecision => {
  const { row, run, action } = decided;
  const result = row.result ?? EPartnerImportRowResult.Error;
  if (action === EPartnerImportRowAction.CreateNew && result !== EPartnerImportRowResult.Imported) {
    return {
      tone: 'warning',
      text: t('import.pending.done.notCreated', {
        title: formatPartnerImportPendingTitle(row.rowNumber, run, t),
        result: t(`import.rows.result.${result}`),
        reason: formatPartnerImportReason(row, t),
      }),
    };
  }
  return {
    tone: 'success',
    text: describeDone(decided, t),
    more:
      row.createdMergeSuggestions.length > 0 ? t('import.pending.done.mergeSuggested') : undefined,
  };
};

/**
 * Why a choice was not saved. `PARTNER_INACTIVE` says nothing here: the card asks to use the
 * partner again instead (QT-22 g). `PARTNER_CODE_TAKEN` is the code of the row, which still waits
 * (UC 4.6 6c). `PARTNER_MERGED` and, for "Dùng đối tác này", `NOT_FOUND` are
 * a partner merged or deleted since the rows were read: the suggestions are read again as the
 * error is told, so the user picks again among them rather than reloading the page.
 */
export const getPartnerImportResolveErrorText = (
  error: unknown,
  action: EPartnerImportRowAction | undefined,
  t: TFunction<'partner'>,
): string => {
  if (hasErrorCode(error, EApiErrorCode.PartnerInactive)) return '';
  if (hasErrorCode(error, EApiErrorCode.PartnerImportRowDecided)) {
    return t('error.doneBySomeoneElse', { ns: 'common' });
  }
  if (hasErrorCode(error, EApiErrorCode.PartnerCodeTaken)) {
    return t('import.pending.error.codeTaken', pickMentionValues(error, ['code']));
  }
  if (hasErrorCode(error, EApiErrorCode.PartnerMerged)) return t('import.pending.error.merged');
  if (
    action === EPartnerImportRowAction.UseExisting &&
    hasErrorCode(error, EApiErrorCode.NotFound)
  ) {
    return t('import.pending.error.notFound');
  }
  return getCommonErrorText(error, t);
};

/**
 * The imports the "Lượt nhập" filter offers: those with rows waiting, and the one picked even
 * once its last row is decided, or when it is older than the imports listed.
 */
export const getPartnerImportRunOptions = (
  listed: IPartnerImport[],
  picked: IPartnerImport | undefined,
  pickedId: string,
): IPartnerImport[] => {
  const options = listed.filter((run) => run.pendingCount > 0 || run.id === pickedId);
  return picked && !listed.some(({ id }) => id === picked.id) ? [...options, picked] : options;
};
