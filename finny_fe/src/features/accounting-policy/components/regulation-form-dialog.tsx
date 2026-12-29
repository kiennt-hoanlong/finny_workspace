import { useState } from 'react';

import { ERegulationTopic, REGULATION_DOCUMENT_NO_MAX_LENGTH } from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { LeaveFormQuestion } from '@/features/approval';
import { getLostFile, isRefusedForItself } from '@/features/stored-file';
import {
  DATE_INVALID_KEY,
  getFieldErrors,
  getStandingRefusal,
  useFocusAfterSend,
  useFormLeave,
} from '@/lib';
import {
  Button,
  Callout,
  DateInput,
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

import { useSaveRegulationMutation } from '../hooks';
import { getRegulationFieldErrorText, getRequiredKey } from '../policy-error-text';
import { regulationFormSchema } from '../schemas';
import { usePolicyErrorText } from '../use-policy-error-text';
import styles from './accounting-policy.module.css';
import { RegulationFileField } from './regulation-file-field';

import type { IAccountingRegulation } from '@finny/shared';

import type { TRegulationFormValues } from '../schemas';

interface IRegulationFormDialogProps {
  company: string;
  /** `null` adds one. */
  regulation: IAccountingRegulation | null;
  onSaved: (saved: IAccountingRegulation) => void;
  onCancel: () => void;
}

/** The sentence of each check of the form; the box left empty is what the others mean. */
const OWN_ERROR_KEYS: Readonly<Record<string, string>> = {
  'validation.tooLong': 'error.tooLong',
  [DATE_INVALID_KEY]: DATE_INVALID_KEY,
};

type TField = 'documentNo' | 'issuedOn' | 'appliesFrom' | 'topic' | 'content';

const valuesOf = (regulation: IAccountingRegulation | null) =>
  regulation
    ? { ...regulation, signedFile: regulation.signedFile }
    : { documentNo: '', issuedOn: '', appliesFrom: '', content: '', signedFile: null };

/**
 * "Thêm quy chế", "Sửa" (Figma 177:10015; Quy chế bước 2, 3). A referenced regulation keeps its
 * number, topic and start date. Every wrong field is shown under itself (3a, 3c, 3d, 3e); a file
 * refused by the store keeps the form open with what was typed (3f, 3g).
 */
export const RegulationFormDialog = ({
  company,
  regulation,
  onSaved,
  onCancel,
}: IRegulationFormDialogProps) => {
  const { t } = useTranslation('accountingPolicy');
  const errorText = usePolicyErrorText();
  const form = useForm<TRegulationFormValues>({
    resolver: zodResolver(regulationFormSchema),
    defaultValues: valuesOf(regulation),
  });
  const save = useSaveRegulationMutation(regulation, onSaved);
  const isLocked = regulation?.isReferenced === true;
  // What the last "Lưu" sent, so a refusal under a field goes once that field changes.
  const [sentValues, setSentValues] = useState<TRegulationFormValues | null>(null);
  const values = useWatch({ control: form.control });
  const serverErrors = getFieldErrors(save.error);
  // Said at the file: one refused for itself, or whose upload got no answer.
  const isAboutFile = isRefusedForItself(save.error) || getLostFile(save.error) !== null;
  const refusal =
    !isAboutFile && serverErrors.length === 0
      ? getStandingRefusal(form.formState, save.error)
      : null;
  const leaving = useFormLeave({ isDirty: form.formState.isDirty, onClose: onCancel });
  useFocusAfterSend(save.isPending);
  // The day it applies from is refused beside the day it was issued: either one changed is enough.
  const isAsSent = (field: TField): boolean =>
    (field === 'appliesFrom' ? (['issuedOn', 'appliesFrom'] as const) : [field]).every(
      (name) => values[name] === sentValues?.[name],
    );
  const errorOf = (field: TField): string | undefined => {
    const label = t(`regulation.field.${field}`);
    const own = form.formState.errors[field]?.message;
    if (own) return t(OWN_ERROR_KEYS[own] ?? getRequiredKey(field), { field: label });
    const server = serverErrors.find((item) => item.field === field);
    return server && isAsSent(field) ? getRegulationFieldErrorText(server, label, t) : undefined;
  };
  const renderDate = (name: 'issuedOn' | 'appliesFrom', isDisabled: boolean) => (
    <Field data-invalid={errorOf(name) !== undefined}>
      <FieldLabel htmlFor={`regulation-${name}`}>{t(`regulation.field.${name}`)}</FieldLabel>
      <Controller
        control={form.control}
        name={name}
        render={({ field }) => (
          <DateInput
            aria-invalid={errorOf(name) !== undefined}
            disabled={isDisabled}
            id={`regulation-${name}`}
            onValueChange={(value) => field.onChange(value ?? '')}
            pickerLabel={t(`regulation.field.${name}`)}
            value={field.value || null}
          />
        )}
      />
      <FieldError>{errorOf(name)}</FieldError>
    </Field>
  );

  return (
    <>
      <Dialog open className={styles.dialog} onOpenChange={leaving.requestClose}>
        <form
          noValidate
          className={styles.dialogForm}
          onSubmit={form.handleSubmit((input) => {
            setSentValues(form.getValues());
            save.mutate(input);
          })}
        >
          <DialogHeader>
            <DialogTitle>
              {regulation
                ? t('regulation.form.editTitle', { documentNo: regulation.documentNo })
                : t('regulation.form.addTitle')}
            </DialogTitle>
            <DialogDescription>{t('regulation.form.description', { company })}</DialogDescription>
          </DialogHeader>
          {isLocked ? <Callout title={t('regulation.hint.locked')} tone="info" /> : null}
          <div className={styles.fields}>
            <Field>
              <FieldLabel htmlFor="regulation-company">{t('regulation.field.company')}</FieldLabel>
              <Input disabled id="regulation-company" value={company} />
            </Field>
            <Field data-invalid={errorOf('documentNo') !== undefined}>
              <FieldLabel htmlFor="regulation-documentNo">
                {t('regulation.field.documentNo')}
              </FieldLabel>
              <LimitedInput
                aria-invalid={errorOf('documentNo') !== undefined}
                disabled={isLocked}
                id="regulation-documentNo"
                maxLength={REGULATION_DOCUMENT_NO_MAX_LENGTH}
                cutNote={t('policy.form.valueCut', {
                  name: t('regulation.field.documentNo'),
                  max: REGULATION_DOCUMENT_NO_MAX_LENGTH,
                })}
                {...form.register('documentNo')}
              />
              <FieldError>{errorOf('documentNo')}</FieldError>
            </Field>
            {renderDate('issuedOn', false)}
            {renderDate('appliesFrom', isLocked)}
            <Field className={styles.wide} data-invalid={errorOf('topic') !== undefined}>
              <FieldLabel htmlFor="regulation-topic">{t('regulation.field.topic')}</FieldLabel>
              <Select
                aria-invalid={errorOf('topic') !== undefined}
                disabled={isLocked}
                id="regulation-topic"
                {...form.register('topic')}
              >
                <SelectOption value="">{t('regulation.form.topicPlaceholder')}</SelectOption>
                {Object.values(ERegulationTopic).map((topic) => (
                  <SelectOption key={topic} value={topic}>
                    {t(`topic.${topic}`)}
                  </SelectOption>
                ))}
              </Select>
              <FieldError>{errorOf('topic')}</FieldError>
            </Field>
            <Field className={styles.wide} data-invalid={errorOf('content') !== undefined}>
              <FieldLabel htmlFor="regulation-content">{t('regulation.field.content')}</FieldLabel>
              <Input
                aria-invalid={errorOf('content') !== undefined}
                id="regulation-content"
                {...form.register('content')}
              />
              <p className={`${styles.muted} mindra-text-xs-regular`}>
                {t('regulation.hint.content')}
              </p>
              <FieldError>{errorOf('content')}</FieldError>
            </Field>
            <RegulationFileField control={form.control} refusal={save.error} />
          </div>
          {refusal ? <Callout title={errorText(refusal)} tone="destructive" /> : null}
          <DialogFooter>
            <Button onClick={leaving.requestClose} type="button" variant="outline">
              {t('action.cancel')}
            </Button>
            <Button disabled={save.isPending} type="submit">
              {t('action.save')}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
      <LeaveFormQuestion {...leaving.question} />
    </>
  );
};
