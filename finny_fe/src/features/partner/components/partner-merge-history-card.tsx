import { useState } from 'react';

import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router';

import { BREAKPOINT_QUERIES, useMediaQuery } from '@mindra-ui';

import { PARTNER_MERGE_HISTORY_HASH } from '../config';
import { usePartnerMergesQuery } from '../use-partner-details';
import { usePointedRef } from '../use-pointed-ref';
import { PartnerMergeHistoryItems } from './partner-merge-history-items';
import { PartnerMergeHistoryTable } from './partner-merge-history-table';
import { PartnerMergeSnapshotDialog } from './partner-merge-snapshot-dialog';
import { PartnerSectionCard } from './partner-section-card';
import { PartnerSectionRows } from './partner-section-rows';

import type { IPartnerMerge } from '@finny/shared';

interface IPartnerMergeHistoryCardProps {
  partnerId: string;
}

/**
 * Card "Lịch sử gộp" of the partner page (UC 4.3 step 6; Figma 3426:1085199): the merges the partner
 * took part in, kept or merged, newest first, each with "Xem bản chụp". There is no card for a partner
 * that took part in none, nor while they are first read. A merge just done leads here (UC 4.9 step 7).
 */
export const PartnerMergeHistoryCard = ({ partnerId }: IPartnerMergeHistoryCardProps) => {
  const { t } = useTranslation('partner');
  const { hash } = useLocation();
  const isDesktop = useMediaQuery(BREAKPOINT_QUERIES.desktop);
  const query = usePartnerMergesQuery(partnerId);
  const [opened, setOpened] = useState<IPartnerMerge | null>(null);
  const hasMerges = query.data !== undefined && query.data.length > 0;
  const isPointedAt = hasMerges && hash === PARTNER_MERGE_HISTORY_HASH;
  const titleRef = usePointedRef<HTMLHeadingElement>(isPointedAt ? hash : null);
  const PartnerMergeHistoryList = isDesktop ? PartnerMergeHistoryTable : PartnerMergeHistoryItems;

  if (!hasMerges && !query.isError) return null;
  return (
    <PartnerSectionCard isFlush title={t('mergeHistory.title')} titleRef={titleRef}>
      <PartnerSectionRows query={query}>
        {(merges) => <PartnerMergeHistoryList merges={merges} onOpenSnapshot={setOpened} />}
      </PartnerSectionRows>
      {opened ? (
        <PartnerMergeSnapshotDialog
          merge={opened}
          onClose={() => setOpened(null)}
          partnerId={partnerId}
        />
      ) : null}
    </PartnerSectionCard>
  );
};
