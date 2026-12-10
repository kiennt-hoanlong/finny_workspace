import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { formatVnDateTime } from '@/lib';
import { cn, Select, SelectOption } from '@mindra-ui';

import { getPartnerImportName } from '../import-format';
import { PARTNER_IMPORT_SOURCE_FILTERS, partnerImportSearchParams } from '../import-search-params';
import { PARTNER_FILTER_ALL } from '../search-params';
import styles from './partner-import-pending-filters.module.css';

import type { IPartnerImport } from '@finny/shared';

import type { TPartnerImportSourceFilter } from '../import-search-params';

interface IPartnerImportPendingFiltersProps {
  source: TPartnerImportSourceFilter;
  runId: string;
  /** The imports that still have rows waiting, newest first. */
  runs: IPartnerImport[];
  onSourceChange: (value: TPartnerImportSourceFilter) => void;
  onRunChange: (id: string) => void;
}

/**
 * "Nguồn" and "Lượt nhập" of design 4.6, step 4. A phone keeps only "Nguồn", and "Lượt nhập"
 * once it narrows the list, to widen it again: hiding it then would drop the focus it holds.
 */
export const PartnerImportPendingFilters = ({
  source,
  runId,
  runs,
  onSourceChange,
  onRunChange,
}: IPartnerImportPendingFiltersProps) => {
  const { t } = useTranslation('partner');
  const [isRunShown, setIsRunShown] = useState(runId !== '');
  if (runId !== '' && !isRunShown) setIsRunShown(true);
  const all = t('import.pending.filter.all');
  const getSourceText = (value: TPartnerImportSourceFilter): string =>
    value === PARTNER_FILTER_ALL ? all : t(`import.source.${value}`);

  return (
    <div className={styles.filters}>
      <Select
        aria-label={t('import.pending.filter.source')}
        className={styles.select}
        value={source}
        onChange={(event) =>
          onSourceChange(
            partnerImportSearchParams.pendingSource.parse(event.target.value) ?? PARTNER_FILTER_ALL,
          )
        }
      >
        {PARTNER_IMPORT_SOURCE_FILTERS.map((value) => (
          <SelectOption key={value} value={value}>
            {t('import.pending.filter.sourceValue', { value: getSourceText(value) })}
          </SelectOption>
        ))}
      </Select>
      <Select
        aria-label={t('import.pending.filter.run')}
        className={cn(styles.select, styles.run, isRunShown && styles.active)}
        onChange={(event) => onRunChange(event.target.value)}
        value={runId}
      >
        <SelectOption value="">{t('import.pending.filter.runValue', { value: all })}</SelectOption>
        {runs.map((run) => (
          <SelectOption key={run.id} value={run.id}>
            {t('import.pending.filter.runValue', {
              value: t('import.runs.nameAndTime', {
                name: getPartnerImportName(run),
                time: formatVnDateTime(new Date(run.createdAt)),
              }),
            })}
          </SelectOption>
        ))}
      </Select>
    </div>
  );
};
