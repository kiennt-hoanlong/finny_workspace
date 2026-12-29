import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { EMPTY_HISTORY_RANGE, HistoryPanel } from '@/features/record-history';
import { BREAKPOINT_QUERIES, useMediaQuery } from '@mindra-ui';

import { usePartnerHistoryQuery } from '../use-partner-details';
import { PartnerHistoryDialog } from './partner-history-dialog';
import { PartnerHistoryItems } from './partner-history-items';
import { PartnerHistoryTable } from './partner-history-table';
import { PartnerSectionCard } from './partner-section-card';

import type { IPartnerHistoryEntry } from '@finny/shared';

interface IPartnerHistoryCardProps {
  partnerId: string;
}

/**
 * Card "Lịch sử thay đổi" of the partner page (UC 4.3 step 3, design 4.3): the changes of the
 * partner, its bank accounts, its settings and its other names, newest first, 20 at a time
 * between two days. Whoever may view the partner sees them, a merged one's too.
 */
export const PartnerHistoryCard = ({ partnerId }: IPartnerHistoryCardProps) => {
  const { t } = useTranslation('partner');
  const isTablet = useMediaQuery(BREAKPOINT_QUERIES.tablet);
  const [range, setRange] = useState(EMPTY_HISTORY_RANGE);
  const [shown, setShown] = useState<IPartnerHistoryEntry | null>(null);
  const query = usePartnerHistoryQuery(partnerId, range);
  const PartnerHistoryList = isTablet ? PartnerHistoryTable : PartnerHistoryItems;

  return (
    <PartnerSectionCard isFlush note={t('history.note')} title={t('history.title')}>
      <HistoryPanel
        isFlush
        emptyInRange={t('list.notFound')}
        formatNote={null}
        onRangeChange={setRange}
        query={query}
        range={range}
        renderEntries={(entries) => <PartnerHistoryList entries={entries} onSelect={setShown} />}
      />
      {shown ? <PartnerHistoryDialog entry={shown} onClose={() => setShown(null)} /> : null}
    </PartnerSectionCard>
  );
};
