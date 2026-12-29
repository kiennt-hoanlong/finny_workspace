import { useId } from 'react';

import { PARTNER_CODE_CHANGE_REASON_MAX_LENGTH, PARTNER_CODE_MAX_LENGTH } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { LeaveFormQuestion } from '@/features/approval';
import { getCompanyShortName, useSessionQuery } from '@/features/auth';
import {
  Button,
  Callout,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

import { formatCodeChangeApprovers, getCodeChangeSendErrorText } from '../code-change-format';
import { usePartnerCodeChangeForm } from '../use-partner-code-change-form';
import { usePartnerCodeChangePreviewQuery } from '../use-partner-code-changes';
import styles from './partner-code-change-dialog.module.css';
import { PartnerTextField } from './partner-text-field';

import type { IPartner, IPartnerCodeChange } from '@finny/shared';

interface IPartnerCodeChangeDialogProps {
  /** The partner whose code is to change. */
  partner: Pick<IPartner, 'id' | 'code'>;
  /** "Gửi duyệt" went through: the request waits for approval. */
  onSent: (change: IPartnerCodeChange) => void;
  /** "Hủy" and Escape, once agreed to if something was typed: nothing is sent. */
  onDismiss: () => void;
}

/**
 * Dialog "Đổi mã đối tác" of design 4.10 (Figma 383:23986): the new code and why. Its
 * description says who approves, from the steps the request would take; until they are read it
 * keeps to the first sentence.
 */
export const PartnerCodeChangeDialog = ({
  partner,
  onSent,
  onDismiss,
}: IPartnerCodeChangeDialogProps) => {
  const { t } = useTranslation('partner');
  const id = useId();
  const { form, leaving, submit, isSending, error } = usePartnerCodeChangeForm({
    partner,
    onSent,
    onDismiss,
  });
  const activeCompany = useSessionQuery().data?.activeCompany;
  const { data: preview } = usePartnerCodeChangePreviewQuery({ enabled: true });
  const {
    register,
    formState: { errors },
  } = form;
  const approvers = preview ? formatCodeChangeApprovers(preview, t) : null;
  const description = [t('codeChange.dialog.description'), approvers].filter(Boolean).join(' ');

  /** Messages of the schema are i18n keys. */
  const getErrorText = (message?: string): string | undefined =>
    message ? t(message, { max: PARTNER_CODE_MAX_LENGTH }) : undefined;

  return (
    <Dialog open className={styles.dialog} onOpenChange={leaving.requestClose}>
      <DialogHeader className={styles.header}>
        <DialogTitle>{t('codeChange.dialog.title')}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      <form noValidate className={styles.form} onSubmit={submit}>
        {error ? (
          <Callout title={t('codeChange.dialog.failed')} tone="destructive">
            {getCodeChangeSendErrorText(
              error,
              activeCompany ? getCompanyShortName(activeCompany) : '',
              t,
            )}
          </Callout>
        ) : null}
        <div className={styles.codes}>
          <PartnerTextField
            disabled
            readOnly
            id={`${id}-current`}
            label={t('codeChange.dialog.currentCode')}
            value={partner.code}
          />
          {/* No `maxLength`: UC 4.10 3a has words of its own for a code that is too long. */}
          <PartnerTextField
            isRequired
            autoComplete="off"
            error={getErrorText(errors.newCode?.message)}
            id={`${id}-new`}
            label={t('codeChange.dialog.newCode')}
            {...register('newCode')}
          />
        </div>
        <PartnerTextField
          isRequired
          autoComplete="off"
          error={getErrorText(errors.reason?.message)}
          id={`${id}-reason`}
          label={t('codeChange.dialog.reason')}
          maxLength={PARTNER_CODE_CHANGE_REASON_MAX_LENGTH}
          placeholder={t('codeChange.dialog.reasonPlaceholder')}
          {...register('reason')}
        />
        <DialogFooter className={styles.footer}>
          <Button onClick={leaving.requestClose} variant="outline">
            {t('codeChange.dialog.cancel')}
          </Button>
          <Button disabled={isSending} type="submit">
            {isSending ? t('codeChange.dialog.submitting') : t('codeChange.dialog.submit')}
          </Button>
        </DialogFooter>
      </form>
      <LeaveFormQuestion {...leaving.question} />
    </Dialog>
  );
};
