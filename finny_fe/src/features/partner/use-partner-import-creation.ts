import { useState } from 'react';

import { EApiErrorCode } from '@finny/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useQueryStates } from 'nuqs';
import { useTranslation } from 'react-i18next';

import { LOCALES } from '@/i18n';
import { hasErrorCode, isApiError, isConnectionLost, isSaveLost } from '@/lib';

import { getPartnerImportColumnLabelKey } from './import-columns';
import { readPartnerImportFile } from './import-file';
import { formatPartnerImportFileProblem } from './import-format';
import { partnerImportSearchParams, toShownPartnerImport } from './import-search-params';
import { getCommonErrorText } from './partner-error-text';
import { partnerImportKeys } from './queries';
import { useCreatePartnerImportMutation } from './use-partner-imports';

import type { EPartnerImportColumn } from '@finny/shared';
import type { i18n as II18n, TFunction } from 'i18next';

import type { TPartnerImportFileFailure } from './import-file';

/** What the upload card is told once its file is dealt with. */
export interface IPartnerImportUploadCallbacks {
  /** The API took the file: the card is emptied. */
  onSuccess: () => void;
  /** The browser no longer reads the file, as once it was saved again: the card drops it. */
  onFileLost: () => void;
}

/** "Tải lên" of the upload card: the file read, then sent, and why either did not happen. */
export interface IPartnerImportCreation {
  upload: (file: File, callbacks: IPartnerImportUploadCallbacks) => Promise<void>;
  /** The file is being read or sent. */
  isBusy: boolean;
  /** Why the last file was not read, or why the API did not take it. */
  problemText?: string;
  /** The problem is in the file, which the card marks: not a refusal for another reason. */
  isFileProblem: boolean;
  /** Finny gave no answer to the last file (MSG-CHUNG-35): the card says so, with "Tải lại". */
  isLost: boolean;
  /** Another file was chosen: the reason the last one was refused no longer applies. */
  clearProblem: () => void;
  /** The import of a file that got no answer may have been made all the same: the list tells. */
  readImportsAgain: () => void;
}

const READ_FAILED: TPartnerImportFileFailure = { file: null, problem: 'readFailed' };

/** A column is known by its header in any language: a file made in English reads in Vietnamese. */
const getHeaderTexts = (i18n: II18n): ((key: EPartnerImportColumn) => string[]) => {
  const translators = LOCALES.map((locale) => i18n.getFixedT(locale, 'partner'));
  return (key) => translators.map((t) => t(getPartnerImportColumnLabelKey(key)));
};

/** HTTP 413: the body is more than the server takes; the proxy in front of it says so without a code. */
const PAYLOAD_TOO_LARGE = 413;

/** The API refused the file as more than it takes (UC 4.6 2b). */
const isTooLarge = (error: unknown): boolean =>
  hasErrorCode(error, EApiErrorCode.PartnerImportTooLarge) || isApiError(error, PAYLOAD_TOO_LARGE);

/**
 * Why the API did not take the file. The browser checked the rows and the size of the file before
 * sending it, so a file the API finds too large holds more data than it takes at once; other
 * failures say what failed.
 */
const getUploadErrorText = (error: unknown, t: TFunction<'partner'>): string =>
  isTooLarge(error) ? t('import.upload.problem.bodyTooLarge') : getCommonErrorText(error, t);

/**
 * Reads the file chosen and, when it is the template within the limits, sends it; once the API
 * has taken it, shows its new import, the newest, on the first page. Only the shape of the file
 * is judged here (UC 4.6, 2a and 2b); the API judges each row. Held above the tabs: going to
 * "Dòng chờ chọn" and back while the file is read or on its way keeps "Tải lên" busy, then shows
 * the import or why the file was refused.
 */
export const usePartnerImportCreation = (): IPartnerImportCreation => {
  const { t, i18n } = useTranslation('partner');
  const queryClient = useQueryClient();
  const [, setParams] = useQueryStates(partnerImportSearchParams);
  const creation = useCreatePartnerImportMutation();
  const [isReading, setIsReading] = useState(false);
  // What reading the last file found; the API's answer is the mutation's.
  const [failure, setFailure] = useState<TPartnerImportFileFailure | null>(null);
  // The reader is fetched with the first file: without a connection it gets no answer either.
  const [isReaderLost, setIsReaderLost] = useState(false);
  const isBusy = isReading || creation.isPending;
  const isLost = isReaderLost || isSaveLost(creation.error);

  const clearProblem = (): void => {
    setFailure(null);
    setIsReaderLost(false);
    creation.reset();
  };

  const upload = async (file: File, { onSuccess, onFileLost }: IPartnerImportUploadCallbacks) => {
    clearProblem();
    setIsReading(true);
    const result = await readPartnerImportFile(file, getHeaderTexts(i18n)).catch(
      (error: unknown) => {
        setIsReaderLost(isConnectionLost(error));
        return READ_FAILED;
      },
    );
    setIsReading(false);
    if (result.problem) {
      if (result.problem === 'fileChanged') onFileLost();
      setFailure(result);
      return;
    }
    creation.mutate(result.file, {
      onSuccess: (created) => {
        void setParams({ runsPage: 1, ...toShownPartnerImport(created.id) });
        onSuccess();
      },
    });
  };

  const failureText = failure ? formatPartnerImportFileProblem(failure, t) : undefined;
  const refusalText = creation.error ? getUploadErrorText(creation.error, t) : undefined;

  return {
    upload,
    isBusy,
    problemText: isLost ? undefined : (failureText ?? refusalText),
    // A reader that failed says nothing against the file.
    isFileProblem:
      (failure !== null && failure.problem !== 'readFailed') || isTooLarge(creation.error),
    isLost,
    clearProblem,
    readImportsAgain: () => {
      void queryClient.invalidateQueries({ queryKey: partnerImportKeys.lists() });
    },
  };
};
