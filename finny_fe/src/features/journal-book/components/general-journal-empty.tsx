import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { useWritePermission } from '@/features/access';
import { useSessionQuery } from '@/features/auth';
import { NEW_JOURNAL_ENTRY_PATH } from '@/features/journal';
import { Button, buttonVariants } from '@mindra-ui';

import { formatDayRange } from '../format';
import { BookEmptyState } from './book-empty-state';

import type { IGeneralJournalMeta } from '@finny/shared';

interface IGeneralJournalEmptyProps {
  meta: IGeneralJournalMeta;
  /** The search, the mark or a page past the last one hides lines that exist. */
  isNarrowed: boolean;
  onClearFilters: () => void;
}

/**
 * The journal without a line (UC 4.7, 8a and 8b). Three cases: the filters keep nothing (Figma
 * 1475:262038); the company has no entry at all, told as the use case words it; the days shown
 * hold no posted entry (Figma 1475:261440). "Thêm bút toán" is for whoever may create entries.
 */
export const GeneralJournalEmpty = ({
  meta,
  isNarrowed,
  onClearFilters,
}: IGeneralJournalEmptyProps) => {
  const { t } = useTranslation('journalBook');
  const company = useSessionQuery().data?.activeCompany?.name ?? '';
  const canCreate = useWritePermission(EAuditModule.Fin13, EPermissionAction.Create);

  if (meta.companyHasEntries && isNarrowed) {
    return (
      <BookEmptyState
        description={t('journal.empty.noMatch')}
        icon="search"
        title={t('journal.empty.noMatchTitle')}
        action={
          <Button onClick={onClearFilters} variant="outline">
            {t('journal.empty.clearFilters')}
          </Button>
        }
      />
    );
  }

  const addEntry = canCreate ? (
    <Link className={buttonVariants()} to={NEW_JOURNAL_ENTRY_PATH}>
      {t('journal.empty.addEntry')}
    </Link>
  ) : undefined;
  if (!meta.companyHasEntries) {
    return (
      <BookEmptyState
        action={addEntry}
        icon="document"
        title={t('journal.empty.title')}
        description={
          canCreate
            ? t('journal.empty.company', { company })
            : t('journal.empty.companyReadOnly', { company })
        }
      />
    );
  }
  return (
    <BookEmptyState
      action={addEntry}
      icon="document"
      title={t('journal.empty.title')}
      description={t('journal.empty.range', {
        range: formatDayRange(meta.range.from, meta.range.to),
      })}
    />
  );
};
