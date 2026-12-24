import {
  EPolicyValueKind,
  findPolicyDefinition,
  isPolicyValueAtLaw,
  POLICY_TEXT_MAX_LENGTH,
} from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { getFieldErrors } from '@/lib';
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
import { useRegulationOptionsQuery, useUpdatePolicyChoiceMutation } from '../hooks';
import { findPolicyErrorText, getPolicyFieldErrorText } from '../policy-error-text';
import { policyChoiceFormSchema } from '../schemas';
import styles from './accounting-policy.module.css';

import type { IAccountingPolicyChoice } from '@finny/shared';

import type { TPolicyChoiceFormValues } from '../schemas';

interface IPolicyChoiceDialogProps {
  choice: IAccountingPolicyChoice;
  fiscalYearId: string;
  year: number;
  onSaved: () => void;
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
  fiscalYearId,
  year,
  onSaved,
  onCancel,
}: IPolicyChoiceDialogProps) => {
  const { t } = useTranslation('accountingPolicy');
  const { t: tCommon } = useTranslation('common');
  const regulations = useRegulationOptionsQuery();
  const form = useForm<TPolicyChoiceFormValues>({
    resolver: zodResolver(policyChoiceFormSchema),
    defaultValues: {
      value: toPolicyFormValue(choice.key, choice.value),
      legalBasis: choice.legalBasis,
      regulationId: choice.regulation?.id ?? '',
      reason: choice.reason ?? '',
    },
  });
  const save = useUpdatePolicyChoiceMutation(onSaved);
  const [value, regulationId] = useWatch({
    control: form.control,
    name: ['value', 'regulationId'],
  });
  const name = t(`policy.name.${choice.key}`);
  const definition = findPolicyDefinition(choice.key);
  const isOffLaw = !isPolicyValueAtLaw(choice.key, toPolicyInputValue(choice.key, value));
  const suffixKey = SUFFIX_KEYS[definition.valueKind];
  const chosen = regulations.data?.find((item) => item.id === regulationId);
  const serverErrors = getFieldErrors(save.error);
  const errorOf = (field: TField): string | undefined => {
    const own = form.formState.errors[field]?.message;
    if (own) {
      const key = own === 'validation.tooLong' ? 'error.tooLong' : 'error.required';
      return t(key, { field: t(LABEL_KEYS[field]) });
    }
    const server = serverErrors.find((item) => item.field === field);
    return server ? getPolicyFieldErrorText(server.code, name, t) : undefined;
  };
  const refusal =
    save.error && serverErrors.length === 0 ? findPolicyErrorText(save.error, t, tCommon) : null;
  const handleSave = (values: TPolicyChoiceFormValues): void =>
    save.mutate({
      fiscalYearId,
      key: choice.key,
      input: {
        value: toPolicyInputValue(choice.key, values.value),
        legalBasis: values.legalBasis,
        regulationId: values.regulationId || null,
        reason: values.reason.trim() || null,
      },
    });

  return (
    <Dialog open className={styles.dialog} onOpenChange={onCancel}>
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
            {(regulations.data ?? []).map((item) => (
              <SelectOption key={item.id} value={item.id}>
                {item.documentNo}
              </SelectOption>
            ))}
          </Select>
          <FieldError>{errorOf('regulationId')}</FieldError>
          {chosen?.isMissingFile ? (
            <p className={`${styles.warning} mindra-text-xs-regular`}>
              {t('policy.form.missingFile', { documentNo: chosen.documentNo })}
            </p>
          ) : null}
        </Field>
        {isOffLaw ? (
          <Field data-invalid={errorOf('reason') !== undefined}>
            <FieldLabel htmlFor="policy-reason">{t('policy.form.reason')}</FieldLabel>
            <Input
              id="policy-reason"
              placeholder={t('policy.form.reasonPlaceholder')}
              {...form.register('reason')}
            />
            <FieldError>{errorOf('reason')}</FieldError>
          </Field>
        ) : null}
        {refusal ? <Callout title={refusal} tone="destructive" /> : null}
        <DialogFooter>
          <Button onClick={onCancel} type="button" variant="outline">
            {t('action.cancel')}
          </Button>
          <Button disabled={save.isPending} type="submit">
            {t('action.save')}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
};
