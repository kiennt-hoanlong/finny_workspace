import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { ApprovalTextField, ChoiceReadNotice, LeaveFormQuestion } from '@/features/approval';
import { getCompanyShortName, useWorkingCompaniesQuery } from '@/features/auth';
import { getStandingRefusal, useFocusAfterSend, useFormLeave, useKeptRead } from '@/lib';
import {
  Button,
  Callout,
  Checkbox,
  cn,
  Dialog,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldError,
  FieldLabel,
  Select,
  SelectOption,
} from '@mindra-ui';

import { ATTACHMENT_RULE_NOTE_MAX_LENGTH } from '../config';
import { useCreateAttachmentRuleMutation, useUpdateAttachmentRuleMutation } from '../hooks';
import { attachmentRuleFormSchema, ownAttachmentRuleFormSchema } from '../schemas';
import { useVoucherTypeErrorText } from '../use-voucher-type-error-text';
import styles from './voucher-type.module.css';

import type {
  IVoucherAttachmentRule,
  IVoucherAttachmentRuleInput,
  IVoucherTypeDetail,
} from '@finny/shared';

import type { IAttachmentRuleFormValues } from '../schemas';

interface IAttachmentRuleDialogProps {
  type: IVoucherTypeDetail;
  /** The rule to edit; `null` adds a company's own rule. */
  rule: IVoucherAttachmentRule | null;
  onClose: () => void;
  onDone: (saved: IVoucherAttachmentRule) => void;
}

type TRuleOutput = IVoucherAttachmentRuleInput & { companyId: string };

/** The active companies the user works in that have no own rule for the type yet (QT-46 a). */
const useFreeCompanies = (type: IVoucherTypeDetail) => {
  const taken = new Set(
    type.attachmentRules.flatMap(({ company }) => (company ? [company.id] : [])),
  );
  const read = useKeptRead(useWorkingCompaniesQuery(true), { isKeptWhenRefused: true });
  const companies = (read.data ?? []).filter(({ id, isActive }) => isActive && !taken.has(id));
  return { read, companies };
};

/**
 * Bảng 4.10b. "Thêm quy định riêng" (bước 5, 6): a company, "Cần đính kèm" and a note; 5a stays in
 * the dialog. "Sửa" of a rule (bước 4): "Cần đính kèm" and the note of the shared rule or of a
 * company's own. Not drawn in Figma: built from the spec with the fields of the rules table.
 */
export const AttachmentRuleDialog = ({
  type,
  rule,
  onClose,
  onDone,
}: IAttachmentRuleDialogProps) => {
  const { t } = useTranslation('voucherType');
  const errorText = useVoucherTypeErrorText();
  const { read, companies } = useFreeCompanies(type);
  const isAdd = rule === null;
  const form = useForm<IAttachmentRuleFormValues, unknown, TRuleOutput>({
    resolver: zodResolver(isAdd ? ownAttachmentRuleFormSchema : attachmentRuleFormSchema),
    defaultValues: {
      companyId: '',
      attachmentRequired: rule?.attachmentRequired ?? true,
      note: rule?.note ?? '',
    },
  });
  const create = useCreateAttachmentRuleMutation(onDone);
  const update = useUpdateAttachmentRuleMutation(onDone);
  const save = isAdd ? create : update;
  const { errors, isDirty } = form.formState;
  const companyError = errors.companyId?.message;
  const noteError = errors.note?.message;
  const title = rule
    ? t(rule.company ? 'rule.editOwnTitle' : 'rule.editSharedTitle', {
        company: rule.company?.name,
        type: type.name,
      })
    : t('rule.add');
  const refusal = getStandingRefusal(form.formState, save.error);
  const leaving = useFormLeave({ isDirty, onClose });
  useFocusAfterSend(save.isPending);

  const handleSave = ({ companyId, attachmentRequired, note }: TRuleOutput): void => {
    if (rule)
      update.mutate({
        typeId: type.id,
        ruleId: rule.id,
        // The version the dialog was opened on: the type may be read again behind it.
        input: { attachmentRequired, note, expectedUpdatedAt: rule.updatedAt },
      });
    else create.mutate({ typeId: type.id, input: { companyId, attachmentRequired, note } });
  };

  return (
    <>
      <Dialog open className={styles.dialog} onOpenChange={leaving.requestClose}>
        <form noValidate className={styles.dialogForm} onSubmit={form.handleSubmit(handleSave)}>
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
          </DialogHeader>
          {isAdd ? (
            <Field data-invalid={Boolean(companyError)}>
              <FieldLabel className={styles.required} htmlFor="attachment-rule-company">
                {t('rule.company')}
              </FieldLabel>
              <Select
                aria-invalid={Boolean(companyError)}
                id="attachment-rule-company"
                {...form.register('companyId')}
              >
                <SelectOption value="">{t('rule.companyPlaceholder')}</SelectOption>
                {companies.map((company) => (
                  <SelectOption key={company.id} value={company.id}>
                    {getCompanyShortName(company)}
                  </SelectOption>
                ))}
              </Select>
              <FieldError>{companyError ? t(companyError) : undefined}</FieldError>
              <ChoiceReadNotice describeError={errorText} reads={[read]} />
            </Field>
          ) : null}
          <label className={cn(styles.checkboxLabel, 'mindra-text-sm-regular')}>
            <Checkbox {...form.register('attachmentRequired')} />
            {t('rule.attachmentRequired')}
          </label>
          <ApprovalTextField
            errorText={noteError ? t(noteError) : undefined}
            id="attachment-rule-note"
            label={t('rule.note')}
            maxLength={ATTACHMENT_RULE_NOTE_MAX_LENGTH}
            cutNote={t('error.cut', {
              field: t('rule.note'),
              max: ATTACHMENT_RULE_NOTE_MAX_LENGTH,
            })}
            {...form.register('note')}
          />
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
