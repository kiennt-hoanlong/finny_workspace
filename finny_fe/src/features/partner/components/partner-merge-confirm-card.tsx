import { useEffect, useId, useMemo } from 'react';

import { PARTNER_MERGE_VERIFICATION_NOTE_MAX_LENGTH } from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { useUnsavedChanges } from '@/lib';
import { Button, cn } from '@mindra-ui';

import { createPartnerMergeConfirmSchema } from '../schemas';
import styles from './partner-merge-confirm-card.module.css';
import { PartnerMergeErrorCallout } from './partner-merge-error-callout';
import { PartnerSectionCard } from './partner-section-card';
import { PartnerTextField } from './partner-text-field';

import type { TPartnerMergeConfirmInput, TPartnerMergeConfirmValues } from '../schemas';

interface IPartnerMergeConfirmCardProps {
  /** Code of the partner that would be merged into the other: the one not kept. */
  mergedCode: string;
  /** The two partners' tax codes or document numbers differ (QT-13.2): a note is required. */
  needsVerification: boolean;
  /** They differ in "Công ty trong nhóm" (QT-13.1 b): only "Không phải một đối tượng" is left. */
  isBlocked: boolean;
  /** The merge or the rejection is on its way: the buttons wait for it. */
  isPending?: boolean;
  /** The merge is on its way: its button says so. */
  isConfirming?: boolean;
  /** Translated reason the last command failed. It takes the focus as it shows. */
  error?: string;
  onConfirm: (input: TPartnerMergeConfirmInput) => void;
  /** "Xác nhận gộp" with a box empty or wrong: the card says which, and nothing is sent. */
  onInvalid: () => void;
  /** "Không phải một đối tượng": opens the dialog that asks for the reason. */
  onReject: () => void;
}

/**
 * Card "Xác nhận" of design 4.9 (Figma 736:360055, 739:109890), shown to an accountant only.
 * Switching the partner kept gives a new `mergedCode`: the code typed for the other partner is
 * cleared, the verification note stays, since an identity mismatch belongs to the pair
 * (QT-13.2 a).
 */
export const PartnerMergeConfirmCard = ({
  mergedCode,
  needsVerification,
  isBlocked,
  isPending = false,
  isConfirming = false,
  error,
  onConfirm,
  onInvalid,
  onReject,
}: IPartnerMergeConfirmCardProps) => {
  const { t } = useTranslation('partner');
  const verificationId = useId();
  const codeId = useId();
  const irreversibleId = useId();
  const schema = useMemo(
    () => createPartnerMergeConfirmSchema({ mergedCode, needsVerification }),
    [mergedCode, needsVerification],
  );
  const {
    register,
    handleSubmit,
    resetField,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<TPartnerMergeConfirmValues, unknown, TPartnerMergeConfirmInput>({
    resolver: zodResolver(schema),
    defaultValues: { verificationNote: '', typedCode: '' },
  });
  useUnsavedChanges(isDirty);
  // Held from the click itself, while the form is checked: a second click sends nothing.
  const isHeld = isPending || isSubmitting;

  // A code typed for the partner merged before is not the code to type now: clear it, and
  // its error with it.
  useEffect(() => {
    resetField('typedCode');
  }, [mergedCode, resetField]);
  const getErrorText = (message?: string): string | undefined =>
    message ? t(message, { code: mergedCode }) : undefined;
  const handleConfirm = (input: TPartnerMergeConfirmInput): void => {
    onConfirm(input);
  };

  return (
    <PartnerSectionCard title={t('merge.confirm.title')}>
      <form noValidate className={styles.form} onSubmit={handleSubmit(handleConfirm, onInvalid)}>
        {needsVerification ? (
          <PartnerTextField
            isRequired
            error={getErrorText(errors.verificationNote?.message)}
            id={verificationId}
            label={t('merge.confirm.verification')}
            maxLength={PARTNER_MERGE_VERIFICATION_NOTE_MAX_LENGTH}
            placeholder={t('merge.confirm.verificationPlaceholder')}
            {...register('verificationNote')}
          />
        ) : null}
        <PartnerTextField
          isRequired
          autoComplete="off"
          error={getErrorText(errors.typedCode?.message)}
          id={codeId}
          label={t('merge.confirm.typedCode')}
          spellCheck={false}
          {...register('typedCode')}
        />
        <p className={cn(styles.irreversible, 'mindra-text-sm-regular')} id={irreversibleId}>
          {t('merge.confirm.irreversible')}
        </p>
        {/* The button just clicked is held, so the focus would fall back to the page: the
            failure takes it, and comes into view with it. */}
        {error ? <PartnerMergeErrorCallout title={error} /> : null}
        <div className={styles.actions}>
          <Button disabled={isHeld} onClick={onReject} type="button" variant="outline">
            {t('merge.reject.open')}
          </Button>
          <Button
            aria-describedby={irreversibleId}
            disabled={isBlocked || isHeld}
            type="submit"
            variant="destructive"
          >
            {isConfirming ? t('merge.confirm.submitting') : t('merge.confirm.submit')}
          </Button>
        </div>
      </form>
    </PartnerSectionCard>
  );
};
