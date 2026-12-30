import { useTranslation } from 'react-i18next';

import { Callout, cn } from '@mindra-ui';

import { LINE_REFS } from '../../form-schemas';
import { POSTING_ACCOUNT_FILTER, useAccountOptions } from '../pickers';
import styles from './entry-lines.module.css';
import { getShownBoxes } from './line-usage';
import { listStoppedRows } from './stopped-refs';

import type { TEntryFormValues } from '../../form-schemas';

interface IStoppedRefsNoticeProps {
  values: Pick<TEntryFormValues, 'inputMode' | 'lines' | 'pairs'>;
}

/**
 * At the top of a form filled from another entry: how many of its lines name something out of use
 * since, then which ones, as a box can be in the detail of its row. Goes once all are chosen again.
 */
export const StoppedRefsNotice = ({ values }: IStoppedRefsNoticeProps) => {
  const { t } = useTranslation('journal');
  const { findAccount } = useAccountOptions(POSTING_ACCOUNT_FILTER);
  const rows = listStoppedRows(values, (account) =>
    getShownBoxes(account, findAccount(account?.id ?? null)),
  );
  if (rows.length === 0) return null;
  const columns = LINE_REFS.flatMap((ref) => {
    const lineNos = rows.filter(({ refs }) => refs.includes(ref)).map(({ lineNo }) => lineNo);
    return lineNos.length > 0 ? [{ ref, lineNos: lineNos.join(', ') }] : [];
  });
  const items = columns.map(({ ref }) => t(`entryForm.issue.item.${ref}Id`)).join(', ');
  return (
    <Callout title={t('entryForm.copy.stopped', { count: rows.length, items })} tone="warning">
      <ul className={cn(styles.stoppedRows, 'mindra-text-xs-regular')}>
        {columns.map(({ ref, lineNos }) => (
          <li key={ref}>
            {t('entryForm.copy.stoppedRows', { column: t(`entryForm.lines.${ref}`), lineNos })}
          </li>
        ))}
      </ul>
    </Callout>
  );
};
