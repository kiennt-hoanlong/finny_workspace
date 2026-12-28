import { EAuditModule, ENumberingRowFilter, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { APP_PATHS } from '@/constants';
import { useWritePermission } from '@/features/access';
import { useSessionQuery } from '@/features/auth';
import { isApiError } from '@/lib';
import {
  Badge,
  Callout,
  Card,
  cn,
  Field,
  FieldLabel,
  formatIsoAsVnDate,
  Select,
  SelectOption,
} from '@mindra-ui';

import { FIRST_NUMBERING_DATE } from '../config';
import { useNumberingPageParams, useNumberingScreenQuery } from '../hooks';
import { useNumberingActions } from '../use-numbering-actions';
import { useNumberingAdvice } from '../use-numbering-advice';
import { useNumberingErrorText } from '../use-numbering-error-text';
import { NumberingDialogs } from './numbering-dialogs';
import { NumberingRuleTable } from './numbering-rule-table';
import styles from './numbering-rule.module.css';

import type { INumberingScreen } from '@finny/shared';
import type { ChangeEvent, ReactNode } from 'react';

interface INumberingRuleScreenProps {
  loading: ReactNode;
  renderError: (props: { onRetry: () => void; requestId: string | undefined }) => ReactNode;
}

const FILTERS = Object.values(ENumberingRowFilter);

const isFilter = (value: string): value is ENumberingRowFilter =>
  (FILTERS as string[]).includes(value);

/** The title row, the reminder of 1a (none at an inactive company), the filter, the rules and their dialogs. */
const NumberingRuleView = ({ screen }: { screen: INumberingScreen }) => {
  const { t } = useTranslation('numberingRule');
  const company = useSessionQuery().data?.activeCompany?.name ?? '';
  const [{ filter }, setParams] = useNumberingPageParams();
  const actions = useNumberingActions(company);
  const canUpdate = useWritePermission(EAuditModule.Fin02, EPermissionAction.Update);
  const canDelete = useWritePermission(EAuditModule.Fin02, EPermissionAction.Delete);
  const advice = useNumberingAdvice();
  const { rows, suggestedTypeCount } = screen;
  const hasLocked = rows.some(({ rules }) => rules.some(({ isLocked }) => isLocked));

  const handleFilter = (event: ChangeEvent<HTMLSelectElement>): void => {
    const { value } = event.target;
    if (isFilter(value)) void setParams({ filter: value });
  };

  return (
    <div className={styles.screen}>
      <nav
        aria-label={t('page.breadcrumb')}
        className={cn(styles.breadcrumb, 'mindra-text-sm-regular')}
      >
        <Link className={cn(styles.crumb, styles.crumbLink)} to={APP_PATHS.catalogs}>
          {t('page.catalog')}
        </Link>
        <span aria-current="page" className={styles.crumb}>
          {t('page.title')}
        </span>
      </nav>
      <header className={styles.header}>
        <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>{t('page.title')}</h1>
        {company ? <Badge variant="secondary">{company}</Badge> : null}
      </header>
      {suggestedTypeCount > 0 && advice !== 'inactive' ? (
        <Callout title={t(`reminder.${advice}`, { count: suggestedTypeCount })} tone="info" />
      ) : null}
      <div className={styles.filters}>
        <Field className={styles.filter}>
          <FieldLabel htmlFor="numbering-filter">{t('filter.label')}</FieldLabel>
          <Select id="numbering-filter" onChange={handleFilter} value={filter}>
            {FILTERS.map((value) => (
              <SelectOption key={value} value={value}>
                {t(`filter.${value}`)}
              </SelectOption>
            ))}
          </Select>
        </Field>
      </div>
      <Card className={styles.tableCard}>
        <div className={styles.cardHeader}>
          <h2 className={cn(styles.cardTitle, 'mindra-text-base-semibold')}>
            {t('page.cardTitle', { company })}
          </h2>
          <span className={cn(styles.cardNote, 'mindra-text-xs-regular')}>
            {t('page.effectiveSince', { date: formatIsoAsVnDate(FIRST_NUMBERING_DATE) })}
          </span>
        </div>
        {rows.length > 0 ? (
          <div className={styles.tableScroll}>
            <NumberingRuleTable
              canDelete={canDelete}
              canUpdate={canUpdate}
              onAction={actions.open}
              rows={rows}
              selectedKey={actions.selectedKey}
            />
          </div>
        ) : (
          <p className={cn(styles.empty, 'mindra-text-sm-regular')}>{t('empty.filtered')}</p>
        )}
      </Card>
      {hasLocked ? (
        <Callout title={t('lockedNotice.title')} tone="info">
          {advice === 'inactive' ? null : t(`lockedNotice.${advice}`)}
        </Callout>
      ) : null}
      <NumberingDialogs
        companyName={company}
        dialog={actions.dialog}
        onClose={actions.close}
        onDone={actions.finish}
      />
    </div>
  );
};

/**
 * "Danh mục › Đánh số chứng từ" (FIN-02 UC 4.17) of the working company. A refusal of the backend,
 * such as the administrator role, shows its sentence in the page's place.
 */
export const NumberingRuleScreen = ({ loading, renderError }: INumberingRuleScreenProps) => {
  const [{ filter }] = useNumberingPageParams();
  const query = useNumberingScreenQuery(filter);
  const errorText = useNumberingErrorText();

  if (query.isPending) return loading;
  if (query.isError) {
    if (isApiError(query.error, 403)) {
      return <Callout title={errorText(query.error).text} tone="destructive" />;
    }
    const requestId = isApiError(query.error) ? query.error.requestId : undefined;
    const handleRetry = (): void => {
      void query.refetch();
    };
    return renderError({ onRetry: handleRetry, requestId });
  }
  return <NumberingRuleView screen={query.data} />;
};
