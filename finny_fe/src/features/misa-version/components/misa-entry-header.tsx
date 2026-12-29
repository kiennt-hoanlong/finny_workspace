import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import {
  BookPageHeader,
  MisaLabelBadges,
  MisaStateBadge,
  MissingFileBadge,
} from '@/features/journal-book';

import type { IMisaEntryDetail } from '@finny/shared';
import type { ReactNode } from 'react';

interface IMisaEntryHeaderProps {
  detail: Pick<IMisaEntryDetail, 'entry' | 'standing'>;
  actions: ReactNode;
}

/**
 * The top of the page of an entry in the MISA version (Figma 1680:304636): whether it is closed,
 * whether it lacks a file and what it is marked with, in the place of the status of the original.
 */
export const MisaEntryHeader = ({
  detail: { entry, standing },
  actions,
}: IMisaEntryHeaderProps) => {
  const { t } = useTranslation(['misaVersion', 'journalBook']);
  const company = useSessionQuery().data?.activeCompany?.name ?? '';

  return (
    <BookPageHeader
      actions={actions}
      section={t('journalBook:entry.breadcrumb')}
      subtitle={t('detail.subtitle', { company })}
      badges={
        <>
          <MisaStateBadge state={standing.state} />
          <MissingFileBadge entry={entry} />
          <MisaLabelBadges labels={standing.labels} />
        </>
      }
      title={t('journalBook:entry.heading', {
        number: entry.entryNumber,
        description: entry.description,
      })}
    />
  );
};
