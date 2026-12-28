import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { usePermission } from '@/features/access';
import { LeaveFormQuestion } from '@/features/approval';
import { FISCAL_YEARS_PATH, useFiscalYearListQuery } from '@/features/fiscal-year';
import { useKeptRead } from '@/lib';
import { Callout, Field, FieldLabel, Select, SelectOption } from '@mindra-ui';

import { useAccountingPolicyParams } from '../hooks';
import { useLeaveQuestion } from '../use-leave-question';
import styles from './accounting-policy.module.css';
import { ControlSettingsSection } from './control-settings-section';
import { PolicySections } from './policy-sections';

import type { ChangeEvent } from 'react';

import type { IAccountingPolicyScreenProps } from './accounting-policy-screen';

interface IPolicyTabProps extends IAccountingPolicyScreenProps {
  company: string;
}

/**
 * "Lựa chọn chính sách" (Figma 743:105381): the choices of the year picked, then the control
 * parameters and the CEO options of the company, which are not per year (QT-82, QT-88).
 */
export const PolicyTab = ({ company, loading, renderError }: IPolicyTabProps) => {
  const { t } = useTranslation('accountingPolicy');
  const { data: years, failure } = useKeptRead(useFiscalYearListQuery({}), {
    // The values changed for the year shown live below: they are not dropped for a list.
    isKeptWhenRefused: true,
  });
  const [params, setParams] = useAccountingPolicyParams();
  const leaving = useLeaveQuestion();
  const canOpenYear = usePermission(EAuditModule.Fin02, EPermissionAction.Create);

  if (failure) return renderError(failure);
  if (!years) return loading;
  const sorted = [...years].sort((a, b) => b.year - a.year);
  const yearId = sorted.find((item) => item.id === params.year)?.id ?? sorted[0]?.id ?? null;
  const handleYear = (event: ChangeEvent<HTMLSelectElement>): void => {
    const next = event.currentTarget.value;
    leaving.ask(() => setParams({ year: next }));
  };

  return (
    <div className={styles.section}>
      <Field className={styles.filterField}>
        <FieldLabel htmlFor="policy-year">{t('policy.yearLabel')}</FieldLabel>
        <Select
          disabled={yearId === null}
          id="policy-year"
          onChange={handleYear}
          value={yearId ?? ''}
        >
          {sorted.map((item) => (
            <SelectOption key={item.id} value={item.id}>
              {t('policy.yearOption', { year: item.year })}
            </SelectOption>
          ))}
        </Select>
      </Field>
      {yearId ? (
        <PolicySections
          company={company}
          fiscalYearId={yearId}
          loading={loading}
          renderError={renderError}
        />
      ) : (
        <>
          <Callout title={t('policy.noYear', { company })} tone="info">
            {canOpenYear ? <Link to={FISCAL_YEARS_PATH}>{t('policy.openYear')}</Link> : null}
          </Callout>
          <ControlSettingsSection company={company} loading={loading} renderError={renderError} />
        </>
      )}
      <LeaveFormQuestion {...leaving.question} />
    </div>
  );
};
