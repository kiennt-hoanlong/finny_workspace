import { useTranslation } from 'react-i18next';

import { LeaveFormQuestion } from '@/features/approval';
import { useFocusAfterSend } from '@/lib';
import { Button, Callout } from '@mindra-ui';

import { PartnerFormFields } from './partner-form-fields';
import styles from './partner-form.module.css';
import { PartnerSectionCard } from './partner-section-card';
import { showOnScreen } from './show-on-screen';

import type { useFormLeave } from '@/lib';

import type { TPartnerFormApi } from '../use-partner-form';
import type { IPartnerNumberReveal } from '../use-partner-number-reveal';

interface IPartnerFormProps {
  form: TPartnerFormApi;
  /** The code of a saved partner changes only through an approved code change (design 4.10). */
  isCodeLocked?: boolean;
  /** "Hiện" of the saved partner the form was filled from (QT-34 c). */
  reveal?: IPartnerNumberReveal;
  isSaving: boolean;
  /** Translated reason the last save failed, when no field explains it. */
  errorText?: string;
  /** "Hủy", which asks first once something was typed (MSG-CHUNG-37). */
  leaving: Pick<ReturnType<typeof useFormLeave>, 'requestClose' | 'question'>;
  /** "Lưu": checks the form, then saves it. */
  onSubmit: () => void;
}

/** Card "Thông tin đối tác" of design 4.2, for a new partner and for one being edited. */
export const PartnerForm = ({
  form,
  isCodeLocked = false,
  reveal,
  isSaving,
  errorText,
  leaving,
  onSubmit,
}: IPartnerFormProps) => {
  const { t } = useTranslation('partner');
  useFocusAfterSend(isSaving);

  return (
    <>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
      >
        <PartnerSectionCard note={t('form.requiredNote')} title={t('form.cardTitle')}>
          {/* The button that failed sits below the card: the reason is brought into view. */}
          {errorText ? (
            <Callout ref={showOnScreen} title={t('form.saveFailed')} tone="destructive">
              {errorText}
            </Callout>
          ) : null}
          <PartnerFormFields form={form} isCodeLocked={isCodeLocked} reveal={reveal} />
          <div className={styles.actions}>
            <Button
              disabled={isSaving}
              onClick={leaving.requestClose}
              type="button"
              variant="outline"
            >
              {t('form.cancel')}
            </Button>
            <Button disabled={isSaving} type="submit">
              {isSaving ? t('form.saving') : t('form.save')}
            </Button>
          </div>
        </PartnerSectionCard>
      </form>
      {/* Outside the form: its buttons answer the question, they save nothing. */}
      <LeaveFormQuestion {...leaving.question} />
    </>
  );
};
