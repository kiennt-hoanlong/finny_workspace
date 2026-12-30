import { useTranslation } from 'react-i18next';

import { usePartnerListParams } from '../use-partner-list';
import { PartnerSearchBox } from './partner-search-box';

/**
 * Search box of the partner list. "Xuất ra Excel" pressed right after typing reads the search from
 * the URL, which has it once the box is left.
 */
export const PartnerSearchInput = ({ className }: { className?: string }) => {
  const { t } = useTranslation('partner');
  const [{ q }, setParams] = usePartnerListParams();

  return (
    <PartnerSearchBox className={className} label={t('list.search')} onSearch={setParams} q={q} />
  );
};
