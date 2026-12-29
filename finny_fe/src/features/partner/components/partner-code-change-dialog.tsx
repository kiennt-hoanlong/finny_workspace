import { useId } from 'react';

import {
  normalizePartnerCode,
  PARTNER_CODE_CHANGE_REASON_MAX_LENGTH,
  PARTNER_CODE_MAX_LENGTH,
} from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { LeaveFormQuestion } from '@/features/approval';
import { getCompanyShortName, useSessionQuery } from '@/features/auth';
import { useFocusAfterSend, useHoldEscape } from '@/lib';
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
  /** "Hủy" and Escape, once the user agreed to lose what was typed: nothing is sent. */
  onDismiss: () => void;
}

/**
 * Dialog "Đổi mã đối tác" of design 4.10 (Figma 383:23986): the new code and why. Its
 * description says who approves, from the steps the request would take; until they are read it
 * keeps to the first sentence. While the request is on its way neither "Hủy" nor Escape closes the
 * dialog, as it cannot be called back.
 */
export const PartnerCodeChangeDialog = ({
  partner,
  onSent,
  onDismiss,
}: IPartnerCodeChangeDialogProps) => {
  const { t } = useTranslation('partner');
  const { t: tCommon } = useTranslation('common');
  const id = useId();
  const { form, leaving, submit, isSending, error } = usePartnerCodeChangeForm({
    partner,
    onSent,
    onDismiss,
  });
  useHoldEscape(isSending);
  useFocusAfterSend(isSending);
  const activeCompany = useSessionQuery().data?.activeCompany;
  const { data: preview } = usePartnerCodeChangePreviewQuery({ enabled: true });
  const {
    register,
    formState: { errors },
  } = form;
  const approvers = preview ? formatCodeChangeApprovers(preview, t) : null;
  const description = [t('codeChange.dialog.description'), approvers].filter(Boolean).join(' ');

  const handleOpenChange = (): void => {
    if (!isSending) leaving.requestClose();
  };
  /** Messages of the schema are i18n keys, some of which name the limit or the code. */
  const getErrorText = (message?: string): string | undefined =>
    message
      ? t(message, {
          max: PARTNER_CODE_MAX_LENGTH,
          code: normalizePartnerCode(form.getValues('newCode')),
        })
      : undefined;

  return (
    <>
      <Dialog open className={styles.dialog} onOpenChange={handleOpenChange}>
        <DialogHeader className={styles.header}>
          <DialogTitle>{t('codeChange.dialog.title')}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <form noValidate className={styles.form} onSubmit={submit}>
          {error ? (
            <Callout title={t('codeChange.dialog.failed')} tone="destructive">
              {getCodeChangeSendErrorText(
                error,
                {
                  company: activeCompany ? getCompanyShortName(activeCompany) : '',
                  code: partner.code,
                },
                t,
                tCommon,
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
            <PartnerTextField
              isRequired
              autoComplete="off"
              error={getErrorText(errors.newCode?.message)}
              id={`${id}-new`}
              label={t('codeChange.dialog.newCode')}
              maxLength={PARTNER_CODE_MAX_LENGTH}
              {...register('newCode')}
            />
          </div>
          <PartnerTextField
            isRequired
            autoComplete="off"
            error={getErrorText(errors.reason?.message)}
            id={`${id}-reason`}
            label={t('reason.label')}
            maxLength={PARTNER_CODE_CHANGE_REASON_MAX_LENGTH}
            placeholder={t('codeChange.dialog.reasonPlaceholder')}
            {...register('reason')}
          />
          <DialogFooter className={styles.footer}>
            <Button
              disabled={isSending}
              onClick={leaving.requestClose}
              type="button"
              variant="outline"
            >
              {t('codeChange.dialog.cancel')}
            </Button>
            <Button disabled={isSending} type="submit">
              {isSending ? t('codeChange.dialog.submitting') : t('codeChange.dialog.submit')}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
      <LeaveFormQuestion {...leaving.question} />
    </>
  );
};
