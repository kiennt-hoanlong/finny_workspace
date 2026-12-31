import { useState } from 'react';

import {
  EApiErrorCode,
  EPolicyValueKind,
  findPolicyDefinition,
  getPolicyValueMaxLength,
  isPolicyValueAtLaw,
  POLICY_REASON_MAX_LENGTH,
  POLICY_TEXT_MAX_LENGTH,
} from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { ApprovalTextField, ChoiceReadNotice, LeaveFormQuestion } from '@/features/approval';
import {
  getFieldErrors,
  getStandingRefusal,
  useFocusAfterSend,
  useFormLeave,
  useKeptRead,
} from '@/lib';
import {
  Button,
  Callout,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldError,
  FieldLabel,
  Input,
  LimitedInput,
  Select,
  SelectOption,
} from '@mindra-ui';

import { formatPolicyValue, toPolicyFormValue, toPolicyInputValue } from '../format';
import { useRegulationOptionsQuery } from '../hooks';
import { getPolicyFieldErrorText } from '../policy-error-text';
import { composePolicyChoiceFormSchema, toPolicyChoiceInput } from '../schemas';
import { usePolicyErrorText } from '../use-policy-error-text';
import styles from './accounting-policy.module.css';

import type { IAccountingPolicyChoice, IPolicyChoiceInput } from '@finny/shared';

import type { TPolicyChoiceFormValues } from '../schemas';

interface IPolicyChoiceDialogProps {
  choice: IAccountingPolicyChoice;
  year: number;
  /** Why the last save was refused, and whether one is under way: of an applied year only. */
  error: unknown;
  isSaving: boolean;
  onSave: (input: IPolicyChoiceInput) => void;
  onCancel: () => void;
}

type TField = keyof TPolicyChoiceFormValues;

/** Issue #26: the fixed text beside dòng 4 and dòng 5. */
const SUFFIX_KEYS = {
  [EPolicyValueKind.Amount]: 'policy.form.amountSuffix',
  [EPolicyValueKind.Months]: 'policy.form.monthsSuffix',
  [EPolicyValueKind.Text]: null,
} as const;

/** The label each field is named by in the sentence of 3c. */
const LABEL_KEYS = {
  value: 'policy.form.value',
  legalBasis: 'policy.form.legalBasis',
  regulationId: 'policy.form.regulation',
  reason: 'policy.form.reason',
} as const satisfies Record<TField, string>;

/**
 * "Sửa lựa chọn" (Figma 752:27506, Lựa chọn bước 4, 5). A value off the law needs a regulation and
 * a reason (5a, 5e); a regulation without its signed file is kept with the note of 5d.
 */
export const PolicyChoiceDialog = ({
  choice,
  year,
  error,
  isSaving,
  onSave,
  onCancel,
}: IPolicyChoiceDialogProps) => {
  const { t } = useTranslation('accountingPolicy');
  const errorText = usePolicyErrorText();
  const regulations = useKeptRead(useRegulationOptionsQuery(), { isKeptWhenRefused: true });
  // Until they are read, the one the choice has.
  const offered = regulations.data ?? (choice.regulation ? [choice.regulation] : []);
  const form = useForm<TPolicyChoiceFormValues>({
    resolver: zodResolver(composePolicyChoiceFormSchema(choice.key)),
    defaultValues: {
      value: toPolicyFormValue(choice.key, choice.value),
      legalBasis: choice.legalBasis,
      regulationId: choice.regulation?.id ?? '',
      reason: choice.reason ?? '',
    },
  });
  const leaving = useFormLeave({ isDirty: form.formState.isDirty, onClose: onCancel });
  useFocusAfterSend(isSaving);
  const [value, regulationId] = useWatch({
    control: form.control,
    name: ['value', 'regulationId'],
  });
  const name = t(`policy.name.${choice.key}`);
  const definition = findPolicyDefinition(choice.key);
  const isOffLaw = !isPolicyValueAtLaw(choice.key, toPolicyInputValue(choice.key, value));
  const suffixKey = SUFFIX_KEYS[definition.valueKind];
  const chosen = offered.find((item) => item.id === regulationId);
  // What the last "Lưu" sent, so a refusal under a field goes once that field changes.
  const [sentValues, setSentValues] = useState<TPolicyChoiceFormValues | null>(null);
  const values = useWatch({ control: form.control });
  const serverErrors = getFieldErrors(error);
  const findServerCode = (field: TField): string | undefined =>
    serverErrors.find((item) => item.field === field)?.code;
  const errorOf = (field: TField): string | undefined => {
    const own = form.formState.errors[field]?.message;
    if (own === 'validation.tooLong') {
      return field === 'reason'
        ? t('error.POLICY_REASON_TOO_LONG')
        : t('error.tooLong', { field: t(LABEL_KEYS[field]) });
    }
    const code = own ?? (values[field] === sentValues?.[field] ? findServerCode(field) : undefined);
    if (code === EApiErrorCode.FieldRequired) {
      return t('error.required', { field: t(LABEL_KEYS[field]) });
    }
    return code
      ? getPolicyFieldErrorText(code, name, t, getPolicyValueMaxLength(choice.key))
      : undefined;
  };
  const standing = serverErrors.length === 0 ? getStandingRefusal(form.formState, error) : null;
  const refusal = standing ? errorText(standing) : null;
  const handleSave = (input: TPolicyChoiceFormValues): void => {
    setSentValues(form.getValues());
    onSave(toPolicyChoiceInput(choice.key, input));
  };

  return (
    <>
      <Dialog open className={styles.dialog} onOpenChange={leaving.requestClose}>
        <form noValidate className={styles.dialogForm} onSubmit={form.handleSubmit(handleSave)}>
          <DialogHeader>
            <DialogTitle>{t('policy.form.title', { name })}</DialogTitle>
            <DialogDescription>
              {t('policy.form.description', {
                year,
                lawValue: formatPolicyValue(choice.key, definition.lawValue, t),
              })}
            </DialogDescription>
          </DialogHeader>
          <Field data-invalid={errorOf('value') !== undefined}>
            <FieldLabel htmlFor="policy-value">{t('policy.form.value')}</FieldLabel>
            <div className={styles.inline}>
              <LimitedInput
                cutNote={t('policy.form.valueCut', { name, max: POLICY_TEXT_MAX_LENGTH })}
                id="policy-value"
                inputMode={definition.valueKind === EPolicyValueKind.Text ? 'text' : 'numeric'}
                maxLength={POLICY_TEXT_MAX_LENGTH}
                {...form.register('value')}
              />
              {suffixKey ? <span className="mindra-text-sm-regular">{t(suffixKey)}</span> : null}
            </div>
            <FieldError>{errorOf('value')}</FieldError>
          </Field>
          <Field data-invalid={errorOf('legalBasis') !== undefined}>
            <FieldLabel htmlFor="policy-legal-basis">{t('policy.form.legalBasis')}</FieldLabel>
            <Input id="policy-legal-basis" {...form.register('legalBasis')} />
            <FieldError>{errorOf('legalBasis')}</FieldError>
          </Field>
          <Field data-invalid={errorOf('regulationId') !== undefined}>
            <FieldLabel htmlFor="policy-regulation">{t('policy.form.regulation')}</FieldLabel>
            <Select id="policy-regulation" {...form.register('regulationId')}>
              <SelectOption value="">{t('policy.form.regulationPlaceholder')}</SelectOption>
              {offered.map((item) => (
                <SelectOption key={item.id} value={item.id}>
                  {item.documentNo}
                </SelectOption>
              ))}
            </Select>
            <FieldError>{errorOf('regulationId')}</FieldError>
            <ChoiceReadNotice describeError={errorText} reads={[regulations]} />
            {chosen?.isMissingFile ? (
              <p className={`${styles.warning} mindra-text-xs-regular`}>
                {t('policy.form.missingFile', { documentNo: chosen.documentNo })}
              </p>
            ) : null}
          </Field>
          {isOffLaw ? (
            <ApprovalTextField
              cutNote={t('error.reasonCut')}
              errorText={errorOf('reason')}
              id="policy-reason"
              label={t('policy.form.reason')}
              maxLength={POLICY_REASON_MAX_LENGTH}
              placeholder={t('policy.form.reasonPlaceholder')}
              {...form.register('reason')}
            />
          ) : null}
          {refusal ? <Callout title={refusal} tone="destructive" /> : null}
          <DialogFooter>
            <Button onClick={leaving.requestClose} type="button" variant="outline">
              {t('action.cancel')}
            </Button>
            <Button disabled={isSaving} type="submit">
              {t('action.save')}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
      <LeaveFormQuestion {...leaving.question} />
    </>
  );
};
