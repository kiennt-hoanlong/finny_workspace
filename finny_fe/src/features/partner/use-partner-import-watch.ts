import { useState } from 'react';

import { EPartnerImportStatus } from '@finny/shared';

import { useSessionQuery } from '@/features/auth';

import { PARTNER_IMPORT_PAGE_SIZE } from './import-search-params';
import { isPartnerImportRunning } from './queries';
import { usePartnerImportsQuery } from './use-partner-imports';

import type { IPartnerImport } from '@finny/shared';

/**
 * Watches the newest imports, where one just uploaded runs, through the query of the first page
 * of "Lượt nhập": once an import stops, the rows waiting, their count and the partner list are
 * read again, whichever tab or page of imports is shown, or after the user went back to the
 * directory while it ran (UC 4.6, sync step 7).
 */
export const useWatchPartnerImports = () =>
  usePartnerImportsQuery({ page: 1, limit: PARTNER_IMPORT_PAGE_SIZE });

/**
 * UC 4.6 3a: the uploader of the newest import, when it failed, is told so on opening the page
 * again. It is the newest import as the page opened, so the page says it once: not again on each
 * return to the tab or to the first page of imports, and not for an import that fails while the
 * page is open, whose result says so. A newer import takes its place.
 */
export const useFailedPartnerImport = (): IPartnerImport | undefined => {
  const imports = useWatchPartnerImports();
  const viewerId = useSessionQuery().data?.id;
  const newest = imports.data?.items[0];
  // An import running in what was read before the page opened may have stopped since: only a
  // read made since tells.
  const isKnown =
    imports.data !== undefined &&
    (imports.isFetchedAfterMount || newest === undefined || !isPartnerImportRunning(newest));
  // The newest import as the page opened, when it had failed; '' when it had not.
  const [failedId, setFailedId] = useState<string>();
  if (failedId === undefined && isKnown) {
    setFailedId(newest?.status === EPartnerImportStatus.Failed ? newest.id : '');
  }
  const isUploader = viewerId !== undefined && newest?.createdBy?.id === viewerId;

  return failedId && newest?.id === failedId && isUploader ? newest : undefined;
};
