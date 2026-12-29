import { EApiErrorCode, EPartnerImportRowAction, EPartnerImportRowResult } from '@finny/shared';

import { getErrorTextKey, hasErrorCode, pickMentionValues } from '@/lib';

import { formatPartnerImportPendingTitle, formatPartnerImportReason } from './import-format';

import type { IPartnerImport, IResolvedPartnerImportRow, TPartnerImportRef } from '@finny/shared';
import type { TFunction } from 'i18next';

/** A choice saved, kept as data: its words are made at each render, so they follow the language. */
export interface IPartnerImportDecided {
  row: IResolvedPartnerImportRow;
  /** The import of the row: rows of several imports wait together, under the same numbers. */
  run: TPartnerImportRef;
  action: EPartnerImportRowAction;
}

/** What became of a row once its choice was saved, told above the cards. */
export interface IPartnerImportDecision {
  /** The row decided: the next decision is told anew, even in the same words. */
  rowId: string;
  text: string;
  /** `warning`: "Không phải, tạo mới" created no partner. */
  tone: 'success' | 'warning';
}

/**
 * The outcome of a choice saved (UC 4.6 step 6), naming the row as its card did; "Dùng đối tác này"
 * names what the partner keeps of it instead (QT-22 b). "Không phải, tạo mới" checks the row again
 * first, as the directory may have changed since the import: the row can then end in Error with its
 * reason, such as a group stopped meanwhile, and no partner created.
 */
export const getPartnerImportDecision = (
  { row, run, action }: IPartnerImportDecided,
  t: TFunction<'partner'>,
): IPartnerImportDecision => {
  const title = formatPartnerImportPendingTitle(row.rowNumber, run, t);
  const result = row.result ?? EPartnerImportRowResult.Error;
  if (action === EPartnerImportRowAction.CreateNew && result !== EPartnerImportRowResult.Imported) {
    return {
      rowId: row.id,
      tone: 'warning',
      text: t('import.pending.done.notCreated', {
        title,
        result: t(`import.rows.result.${result}`),
        reason: formatPartnerImportReason(row, t),
      }),
    };
  }
  const code = row.partner?.code ?? '';
  return {
    rowId: row.id,
    tone: 'success',
    text:
      row.savedAlias === null
        ? t(`import.pending.done.${action}`, { title, code })
        : t('import.pending.done.aliasSaved', { code, name: row.savedAlias }),
  };
};

/**
 * Why a choice was not saved. `PARTNER_INACTIVE` says nothing here: the card asks to use the
 * partner again instead (QT-22 g). `PARTNER_CODE_TAKEN` is the code of the row, which still waits
 * (UC 4.6 6c). `PARTNER_MERGED` and, for "Dùng đối tác này", `NOT_FOUND` are
 * a partner merged or deleted since the rows were read: the suggestions are read again before
 * the error is told, so the user picks again among them rather than reloading the page.
 */
export const getPartnerImportResolveErrorText = (
  error: unknown,
  action: EPartnerImportRowAction | undefined,
  t: TFunction<'partner'>,
): string => {
  if (hasErrorCode(error, EApiErrorCode.PartnerInactive)) return '';
  if (hasErrorCode(error, EApiErrorCode.PartnerImportRowDecided)) {
    return t('import.pending.error.decided');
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
  return t(getErrorTextKey(error), { ns: 'common' });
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
