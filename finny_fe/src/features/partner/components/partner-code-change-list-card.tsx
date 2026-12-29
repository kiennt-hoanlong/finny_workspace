import { useTranslation } from 'react-i18next';

import { BREAKPOINT_QUERIES, useMediaQuery } from '@mindra-ui';

import { usePartnerCodeChangesQuery } from '../use-partner-details';
import { usePointedCodeChange } from '../use-pointed-code-change';
import { PartnerCodeChangeListItems } from './partner-code-change-list-items';
import { PartnerCodeChangeListTable } from './partner-code-change-list-table';
import { PartnerSectionCard } from './partner-section-card';
import { PartnerSectionRows } from './partner-section-rows';

interface IPartnerCodeChangeListCardProps {
  partnerId: string;
}

/**
 * Card "Yêu cầu đổi mã" of the partner page (UC 4.3 step 1, design 4.3): the requests to change the
 * partner's code, newest first, each leading to its page (UC 4.10). There is no card for a partner
 * whose code nobody asked to change, nor while the requests are first read.
 */
export const PartnerCodeChangeListCard = ({ partnerId }: IPartnerCodeChangeListCardProps) => {
  const { t } = useTranslation('partner');
  const isTablet = useMediaQuery(BREAKPOINT_QUERIES.tablet);
  const query = usePartnerCodeChangesQuery(partnerId);
  const pointed = usePointedCodeChange(query.data);
  const hasChanges = query.data !== undefined && query.data.length > 0;
  const PartnerCodeChangeList = isTablet ? PartnerCodeChangeListTable : PartnerCodeChangeListItems;

  if (!hasChanges && !query.isError) return null;
  return (
    <PartnerSectionCard isFlush title={t('codeChange.title')}>
      <PartnerSectionRows query={query}>
        {(changes) => <PartnerCodeChangeList changes={changes} pointed={pointed} />}
      </PartnerSectionRows>
    </PartnerSectionCard>
  );
};
