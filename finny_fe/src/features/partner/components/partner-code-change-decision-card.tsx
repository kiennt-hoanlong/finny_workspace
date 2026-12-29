import { useId } from 'react';

import { PARTNER_CODE_CHANGE_REJECT_REASON_MAX_LENGTH } from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { useFocusAfterSend, useUnsavedChanges } from '@/lib';
import { Button } from '@mindra-ui';

import { formatCodeChangeStepActor } from '../code-change-format';
import { partnerCodeChangeRejectFormSchema } from '../schemas';
import formStyles from './partner-form.module.css';
import { PartnerSectionCard } from './partner-section-card';
import { PartnerTextField } from './partner-text-field';

import type { IPartnerCodeChangeStep, TPartnerCodeChangeStepRole } from '@finny/shared';

import type { TPartnerCodeChangeRejectFormValues } from '../schemas';

interface IPartnerCodeChangeDecisionCardProps {
  /** The step that waits for the viewer. */
  step: IPartnerCodeChangeStep;
  isApproving: boolean;
  isRejecting: boolean;
  /** "Duyệt", for the step the viewer saw. */
  onApprove: (role: TPartnerCodeChangeStepRole) => void;
  /** "Từ chối", with the reason. */
  onReject: (role: TPartnerCodeChangeStepRole, reason: string) => void;
  /** "Từ chối" with no reason: the card says so, and nothing is sent. */
  onReasonMissing: () => void;
}

/**
 * Card "Duyệt bước …" of design 4.10 (Figma 383:23986), for the approver whose turn it is.
 * "Từ chối" needs a reason (UC 4.10 4a, 5a) and "Duyệt" needs none. Enter in the reason box
 * rejects, as someone typing a reason means to: it never approves.
 */
export const PartnerCodeChangeDecisionCard = ({
  step,
  isApproving,
  isRejecting,
  onApprove,
  onReject,
  onReasonMissing,
}: IPartnerCodeChangeDecisionCardProps) => {
  const { t } = useTranslation('partner');
  const id = useId();
  const {
    register,
    handleSubmit,
    clearErrors,
    formState: { errors, isDirty },
  } = useForm<TPartnerCodeChangeRejectFormValues>({
    resolver: zodResolver(partnerCodeChangeRejectFormSchema),
    defaultValues: { reason: '' },
  });
  const isDeciding = isApproving || isRejecting;
  useUnsavedChanges(isDirty);
  useFocusAfterSend(isDeciding);
  // Messages of the schema are i18n keys.
  const reasonError = errors.reason?.message;

  const handleReject = handleSubmit(({ reason }) => {
    onReject(step.role, reason);
  }, onReasonMissing);
  const handleApprove = (): void => {
    // The reason an earlier "Từ chối" asked for is not needed to approve.
    clearErrors();
    onApprove(step.role);
  };

  return (
    <form noValidate onSubmit={handleReject}>
      <PartnerSectionCard
        note={t('codeChange.decision.note', { actor: formatCodeChangeStepActor(step, t) })}
        title={t(`codeChange.decision.title.${step.role}`)}
      >
        <PartnerTextField
          autoComplete="off"
          error={reasonError ? t(reasonError) : undefined}
          id={`${id}-reason`}
          label={t('reason.label')}
          maxLength={PARTNER_CODE_CHANGE_REJECT_REASON_MAX_LENGTH}
          placeholder={t('codeChange.decision.reasonPlaceholder')}
          {...register('reason')}
        />
        <div className={formStyles.actions}>
          <Button disabled={isDeciding} type="submit" variant="destructive">
            {isRejecting ? t('codeChange.decision.rejecting') : t('codeChange.decision.reject')}
          </Button>
          <Button disabled={isDeciding} onClick={handleApprove}>
            {isApproving ? t('codeChange.decision.approving') : t('codeChange.decision.approve')}
          </Button>
        </div>
      </PartnerSectionCard>
    </form>
  );
};
