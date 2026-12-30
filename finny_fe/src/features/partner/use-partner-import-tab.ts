import { useQueryStates } from 'nuqs';

import { getPartnerImportPath, partnerImportSearchParams } from './import-search-params';
import { usePartnerImportPendingCountQuery } from './use-partner-imports';

import type { TPartnerImportTab } from './import-search-params';

/** The tab of the import page in the URL, and the count "Dòng chờ chọn · 2" carries. */
export const usePartnerImportTab = () => {
  const [{ tab }, setParams] = useQueryStates(partnerImportSearchParams);
  const pendingCount = usePartnerImportPendingCountQuery().data;

  const setTab = (value: TPartnerImportTab) => {
    void setParams({ tab: value });
  };

  return { tab, setTab, pendingCount };
};

/** Where "Nhập từ Excel" goes. It counts the rows as its label does: none until they are read. */
export const usePartnerImportPath = (): string =>
  getPartnerImportPath(usePartnerImportPendingCountQuery().data ?? 0);
