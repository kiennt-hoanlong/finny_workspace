import { useEffect, useState } from 'react';

import { useTranslation } from 'react-i18next';

import { filterDigits, getErrorTextKey } from '@/lib';
import { Button, cn, Field, FieldError, FieldLabel, Input } from '@mindra-ui';

import styles from './employee.module.css';
import { RevealButton } from './reveal-button';
import { useRevealedNumbers } from './use-revealed-numbers';

import type { IEmployeeDetail } from '@finny/shared';
import type { ChangeEvent } from 'react';

import type { TEmployeeForm } from '../schemas';

type TNumberField = 'citizenId' | 'personalTaxCode' | 'socialInsuranceNo';

/** What the backend reads; more than any number has, so the wrong length is told on "Lưu" (5g). */
const NUMBER_MAX_DIGITS = 20;

interface IPersonalNumberFieldProps {
  form: TEmployeeForm;
  field: TNumberField;
  error: string | null;
  /** The record edited. */
  employee: IEmployeeDetail | undefined;
}

interface IStoredNumberProps {
  id: string;
  employee: IEmployeeDetail;
  field: TNumberField;
  masked: string;
  onRetype: () => void;
}

/** The number a record has: masked, read-only, "Hiện" for whoever may see it (QT-21a d i). */
const StoredNumber = ({ id, employee, field, masked, onRetype }: IStoredNumberProps) => {
  const { t } = useTranslation('employee');
  const { t: tCommon } = useTranslation('common');
  const revealed = useRevealedNumbers(employee.id);
  return (
    <>
      <div className={styles.revealRow}>
        <Input readOnly id={id} value={revealed.shown[field] ?? masked} />
        {employee.actions.canReveal ? <RevealButton field={field} revealed={revealed} /> : null}
        <Button onClick={onRetype} type="button" variant="outline">
          {t('action.retype')}
        </Button>
      </div>
      {revealed.error ? <FieldError>{tCommon(getErrorTextKey(revealed.error))}</FieldError> : null}
    </>
  );
};

/**
 * A personal number of the record form. One the record has stays masked until "Nhập lại" empties the
 * box for a new one, seen in full as it is typed; left empty, the stored one stays (QT-21a h i).
 */
export const PersonalNumberField = ({
  form,
  field,
  error,
  employee,
}: IPersonalNumberFieldProps) => {
  const { t } = useTranslation('employee');
  const [isRetyping, setIsRetyping] = useState(false);
  const { register, setFocus } = form;
  const id = `employee-${field}`;
  const masked = employee?.[field];
  const registered = register(field);

  // "Nhập lại" goes with the focus on it: the box it opens takes it.
  useEffect(() => {
    if (isRetyping) setFocus(field);
  }, [isRetyping, setFocus, field]);

  const handleChange = (event: ChangeEvent<HTMLInputElement>): void => {
    filterDigits(event, NUMBER_MAX_DIGITS);
    void registered.onChange(event);
  };

  return (
    <Field className={cn(masked && styles.wholeRow)}>
      <FieldLabel htmlFor={id}>{t(`form.${field}`)}</FieldLabel>
      {employee && masked && !isRetyping ? (
        <StoredNumber
          employee={employee}
          field={field}
          id={id}
          masked={masked}
          onRetype={() => setIsRetyping(true)}
        />
      ) : (
        <Input
          aria-invalid={error ? true : undefined}
          id={id}
          inputMode="numeric"
          {...registered}
          onChange={handleChange}
        />
      )}
      {isRetyping ? (
        <p className={cn(styles.note, 'mindra-text-xs-regular')}>{t('form.keepNumber')}</p>
      ) : null}
      {error ? <FieldError>{error}</FieldError> : null}
    </Field>
  );
};
