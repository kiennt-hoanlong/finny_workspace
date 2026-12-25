import { EApiErrorCode, getPolicyValueMaxLength } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import {
  Badge,
  Button,
  DataGrid,
  FieldError,
  GridBody,
  GridCell,
  GridHead,
  GridHeaderCell,
  GridRow,
} from '@mindra-ui';

import { formatPolicyValue } from '../format';
import { findChoiceRefusals } from '../policy-drafts';
import { getPolicyFieldErrorText } from '../policy-error-text';
import styles from './accounting-policy.module.css';

import type { EAccountingPolicyKey, IAccountingPolicyChoice } from '@finny/shared';

interface IPolicyChoiceTableProps {
  choices: readonly IAccountingPolicyChoice[];
  canChange: boolean;
  /** The choices are on their way to be saved: what shows is what is sent. */
  isApplying: boolean;
  /** What "Áp dụng cho năm" was refused for: said at the row of each choice (R45). */
  applyError: unknown;
  onEdit: (key: EAccountingPolicyKey) => void;
}

/**
 * The 11 choices of a year (Lựa chọn bước 2). "Sửa" shows in a locked year too, where pressing it
 * says why nothing changes (5b); dòng 1 and 10 never have it.
 */
export const PolicyChoiceTable = ({
  choices,
  canChange,
  isApplying,
  applyError,
  onEdit,
}: IPolicyChoiceTableProps) => {
  const { t } = useTranslation('accountingPolicy');
  const composeRefusal = (key: EAccountingPolicyKey): string =>
    findChoiceRefusals(applyError, key)
      .map((code) =>
        code === EApiErrorCode.FieldRequired
          ? t('error.required', { field: t('policy.form.value') })
          : getPolicyFieldErrorText(code, t(`policy.name.${key}`), t, getPolicyValueMaxLength(key)),
      )
      .join('. ');
  const renderAction = ({ key, isFixed }: IAccountingPolicyChoice) => {
    if (isFixed) return <span className="mindra-text-sm-regular">{t('policy.fixed')}</span>;
    if (!canChange) return null;
    return (
      <Button disabled={isApplying} onClick={() => onEdit(key)} size="sm" variant="ghost">
        {t('action.edit')}
      </Button>
    );
  };

  return (
    <DataGrid className={styles.tableScroll}>
      <GridHead>
        <GridRow>
          <GridHeaderCell>{t('policy.column.name')}</GridHeaderCell>
          <GridHeaderCell>{t('policy.column.value')}</GridHeaderCell>
          <GridHeaderCell>{t('policy.column.legalBasis')}</GridHeaderCell>
          <GridHeaderCell>{t('policy.column.regulation')}</GridHeaderCell>
          <GridHeaderCell>{t('policy.column.status')}</GridHeaderCell>
          <GridHeaderCell />
        </GridRow>
      </GridHead>
      <GridBody>
        {choices.map((choice) => (
          <GridRow key={choice.key}>
            <GridCell>{t(`policy.name.${choice.key}`)}</GridCell>
            <GridCell>
              {formatPolicyValue(choice.key, choice.value, t)}
              <FieldError>{composeRefusal(choice.key)}</FieldError>
            </GridCell>
            <GridCell>{choice.legalBasis}</GridCell>
            <GridCell>
              {choice.regulation?.documentNo ?? ''}
              {choice.regulation?.isMissingFile && !choice.isAtLaw ? (
                <>
                  {' '}
                  <Badge variant="secondary">{t('policy.missingFile')}</Badge>
                  <p className={`${styles.warning} mindra-text-xs-regular`}>
                    {t('policy.form.missingFile', { documentNo: choice.regulation.documentNo })}
                  </p>
                </>
              ) : null}
            </GridCell>
            <GridCell>
              <Badge variant="secondary">
                {choice.isFixed || choice.isLocked
                  ? t('policy.status.locked')
                  : t('policy.status.open')}
              </Badge>
            </GridCell>
            <GridCell>{renderAction(choice)}</GridCell>
          </GridRow>
        ))}
      </GridBody>
    </DataGrid>
  );
};
