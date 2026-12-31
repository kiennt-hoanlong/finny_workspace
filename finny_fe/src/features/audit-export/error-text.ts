import { EApiErrorCode } from '@finny/shared';

import { getErrorTextKey, getNoSaveErrorText, hasErrorCode } from '@/lib';

import type { TFunction } from 'i18next';

/**
 * Why "Xuất Excel" gave no file (UC-04 E1, E2, E3). A lost connection is told as such, never as a
 * save that failed: nothing the user typed is at stake. A refusal the whole app words alike (no
 * permission, another working company) keeps those words; any other failure from the making of
 * the file on is E2.
 */
export const getAuditExportErrorText = (
  error: unknown,
  t: TFunction<'auditExport'>,
  tCommon: TFunction<'common'>,
): string =>
  getNoSaveErrorText(error, tCommon, (failure) => {
    if (hasErrorCode(failure, EApiErrorCode.AuditExportEmpty)) return t('errors.empty');
    if (hasErrorCode(failure, EApiErrorCode.AuditExportTooLarge)) return t('errors.tooLarge');
    const key = getErrorTextKey(failure);
    return key === 'error.unexpected' ? t('errors.failed') : tCommon(key);
  });
