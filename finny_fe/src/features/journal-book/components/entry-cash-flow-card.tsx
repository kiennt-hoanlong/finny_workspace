import { ECashFlowDirection, EJournalEntryStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Card, cn, formatVnNumber } from '@mindra-ui';

import styles from './book-card.module.css';
import { EntryFieldRows } from './entry-field-rows';

import type { ComponentType } from 'react';

import type { IEntrySlotProps } from './entry-detail-slots';
import type { IEntryFieldRow } from './entry-field-rows';

/** The statuses whose cash moves count in the cash flow statement. */
const ON_THE_BOOKS: readonly EJournalEntryStatus[] = [
  EJournalEntryStatus.Posted,
  EJournalEntryStatus.Reversed,
];

interface IEntryCashFlowCardProps extends IEntrySlotProps {
  /** "Sửa chỉ tiêu" of UF-5. */
  actions?: ComponentType<IEntrySlotProps>;
}

/**
 * "Lưu chuyển tiền" (Figma 1475:262943): for each part of a line of a cash account, the indicator
 * of the cash flow statement it counts in, and who chose it. Only an entry on the books counts: a
 * draft gets its indicators on posting, a cancelled entry is off the books, and their designs draw
 * no such card.
 */
export const EntryCashFlowCard = ({ entry, actions: Actions }: IEntryCashFlowCardProps) => {
  const { t } = useTranslation(['journalBook', 'journal']);

  if (!ON_THE_BOOKS.includes(entry.status) || entry.cashFlowLines.length === 0) return null;

  const rows: IEntryFieldRow[] = entry.cashFlowLines.map((part) => {
    const side = part.direction === ECashFlowDirection.In ? 'DEBIT' : 'CREDIT';
    const account = entry.lines.find((line) => line.lineNo === part.lineNo)?.account.code ?? '';
    return {
      id: part.id,
      fields: [
        {
          label: t('entry.cashFlow.line'),
          value: t('entry.cashFlow.lineValue', {
            lineNo: part.lineNo,
            side: t(`journal:side.${side}`),
            account,
            amount: formatVnNumber(part.amount, 0),
          }),
        },
        {
          label: t('entry.cashFlow.indicator'),
          value: part.indicator
            ? `${part.indicator.code} ${part.indicator.name}`
            : t(`entry.cashFlow.classification.${part.classification}`),
        },
        {
          label: t('entry.cashFlow.source'),
          value: t(`entry.cashFlow.sourceValue.${part.source}`),
        },
      ],
    };
  });

  return (
    <Card className={styles.card}>
      <div className={styles.header}>
        <h2 className={cn(styles.title, 'mindra-text-base-semibold')}>
          {t('entry.cashFlow.title')}
        </h2>
        {Actions ? <Actions entry={entry} /> : null}
      </div>
      <EntryFieldRows rows={rows} />
    </Card>
  );
};
