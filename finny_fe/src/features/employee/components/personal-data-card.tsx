import { EEmployeePersonalField } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { getErrorTextKey } from '@/lib';
import {
  Button,
  Callout,
  Card,
  CardHeader,
  CardTitle,
  cn,
  Field,
  FieldLabel,
  Input,
} from '@mindra-ui';

import styles from './employee.module.css';

import type { IEmployeeDetail } from '@finny/shared';

import type { useRevealedNumbers } from './use-revealed-numbers';

const FIELDS = [
  EEmployeePersonalField.CitizenId,
  EEmployeePersonalField.PersonalTaxCode,
  EEmployeePersonalField.SocialInsuranceNo,
] as const;

interface IPersonalDataCardProps {
  employee: IEmployeeDetail;
  revealed: ReturnType<typeof useRevealedNumbers>;
}

/** "Dữ liệu cá nhân" (Figma 736:295904): masked, "Hiện" for HR and the chief accountant. */
export const PersonalDataCard = ({ employee, revealed }: IPersonalDataCardProps) => {
  const { t } = useTranslation('employee');
  const { t: tCommon } = useTranslation('common');
  return (
    <Card className={styles.card}>
      <CardHeader className={styles.cardHeader}>
        <CardTitle>{t('personal.title')}</CardTitle>
        <span className={cn(styles.muted, 'mindra-text-xs-regular')}>{t('personal.masked')}</span>
      </CardHeader>
      <div className={styles.cardBody}>
        {FIELDS.map((field) => {
          const id = `employee-${field}`;
          const stored = employee[field];
          return (
            <Field key={field}>
              <FieldLabel htmlFor={id}>{t(`personal.${field}`)}</FieldLabel>
              <div className={styles.revealRow}>
                <Input readOnly id={id} value={revealed.shown[field] ?? stored ?? ''} />
                {employee.actions.canReveal && stored ? (
                  <Button
                    disabled={revealed.isPending}
                    onClick={() => revealed.reveal(field)}
                    type="button"
                    variant="outline"
                  >
                    {t('action.reveal')}
                  </Button>
                ) : null}
              </div>
            </Field>
          );
        })}
        {revealed.error ? (
          <Callout title={tCommon(getErrorTextKey(revealed.error))} tone="destructive" />
        ) : null}
        {employee.actions.canReveal ? (
          <p className={cn(styles.note, 'mindra-text-xs-regular')}>{t('personal.revealNote')}</p>
        ) : null}
      </div>
    </Card>
  );
};
