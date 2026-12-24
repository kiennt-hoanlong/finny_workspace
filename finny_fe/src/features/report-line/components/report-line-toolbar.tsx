import { EReportTemplate } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { APP_PATHS } from '@/constants';
import { cn, SearchInput, Select, SelectOption, Tabs, TabsList, TabsTrigger } from '@mindra-ui';

import { REPORT_LINE_SEARCH_MAX_LENGTH, SELECTED_REPORT_LINE_PARAM } from '../config';
import { useReportLinePageParams } from '../hooks';
import { REPORT_LINE_FILTERS, REPORT_TEMPLATES } from '../search-params';
import styles from './report-line.module.css';

import type { ChangeEvent } from 'react';

const isTemplate = (value: string): value is EReportTemplate =>
  REPORT_TEMPLATES.some((template) => template === value);

const isFilter = (value: string): value is (typeof REPORT_LINE_FILTERS)[number] =>
  REPORT_LINE_FILTERS.some((filter) => filter === value);

/** The three statements (4.5 bước 1); another one opens on its whole list, no line chosen. */
export const ReportTemplateTabs = () => {
  const { t } = useTranslation('reportLine');
  const [{ template }, setParams] = useReportLinePageParams();
  const handleChange = (value: string): void => {
    if (isTemplate(value)) {
      void setParams({ template: value, [SELECTED_REPORT_LINE_PARAM]: null });
    }
  };

  return (
    <Tabs defaultValue={EReportTemplate.B01} onValueChange={handleChange} value={template}>
      <TabsList aria-label={t('template.label')} variant="line">
        {REPORT_TEMPLATES.map((value) => (
          <TabsTrigger key={value} value={value}>
            {t(`template.${value}`)}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
};

/** The search and the filter over the tree; on B03, the way to the mapping it follows (QT-91 e). */
export const ReportLineToolbar = () => {
  const { t } = useTranslation('reportLine');
  const [{ template, filter, q }, setParams] = useReportLinePageParams();
  const handleFilter = (event: ChangeEvent<HTMLSelectElement>): void => {
    const { value } = event.target;
    if (isFilter(value)) void setParams({ filter: value });
  };

  return (
    <div className={styles.toolbar}>
      <SearchInput
        className={styles.search}
        label={t('filter.search')}
        maxLength={REPORT_LINE_SEARCH_MAX_LENGTH}
        value={q}
        cutNote={t('error.cut', {
          field: t('filter.searchField'),
          max: REPORT_LINE_SEARCH_MAX_LENGTH,
        })}
        onSearch={(text) => {
          void setParams({ q: text || null });
        }}
      />
      <div className={styles.filter}>
        <Select aria-label={t('filter.label')} onChange={handleFilter} value={filter}>
          {REPORT_LINE_FILTERS.map((value) => (
            <SelectOption key={value} value={value}>
              {t(`filter.${value}`)}
            </SelectOption>
          ))}
        </Select>
      </div>
      {template === EReportTemplate.B03 ? (
        <p className={cn(styles.mappingHint, 'mindra-text-sm-regular')}>
          {t('mapping.hint')}
          <Link className={styles.crumbLink} to={APP_PATHS.cashFlowMappings}>
            {t('mapping.link')}
          </Link>
        </p>
      ) : null}
    </div>
  );
};
