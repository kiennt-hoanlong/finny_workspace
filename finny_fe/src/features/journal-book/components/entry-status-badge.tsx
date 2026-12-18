import { EJournalEntryStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Badge } from '@mindra-ui';

import type { ComponentProps } from 'react';

type TBadgeVariant = NonNullable<ComponentProps<typeof Badge>['variant']>;

/** Figma 1475:254875 draws "Nháp" grey and "Đã hủy" red; 1475:262667 draws "Đã ghi sổ" green. */
const VARIANTS: Record<EJournalEntryStatus, TBadgeVariant> = {
  [EJournalEntryStatus.Draft]: 'secondary',
  [EJournalEntryStatus.Posted]: 'success',
  [EJournalEntryStatus.Reversed]: 'warning',
  [EJournalEntryStatus.Cancelled]: 'destructive',
};

/** The status of a journal entry, as the books name it. */
export const EntryStatusBadge = ({ status }: { status: EJournalEntryStatus }) => {
  const { t } = useTranslation('journalBook');
  return <Badge variant={VARIANTS[status]}>{t(`status.${status}`)}</Badge>;
};
