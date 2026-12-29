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
import type { IPartnerFormEditing } from './partner-form-fields';

interface IPartnerFormProps {
  form: TPartnerFormApi;
  /** Left out for a new partner. */
  editing?: IPartnerFormEditing;
  isSaving: boolean;
  /** Translated reason the last save failed, when no field explains it. May hold several lines. */
  errorText?: string;
  /** "Hủy", which asks first once something was typed (MSG-CHUNG-37). */
  leaving: Pick<ReturnType<typeof useFormLeave>, 'requestClose' | 'question'>;
  /** "Lưu": checks the form, then saves it. */
  onSubmit: () => void;
}

/** Card "Thông tin đối tác" of design 4.2, for a new partner and for one being edited. */
export const PartnerForm = ({
  form,
  editing,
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
            <Callout
              ref={showOnScreen}
              className={styles.refusal}
              title={t('form.saveFailed')}
              tone="destructive"
            >
              {errorText}
            </Callout>
          ) : null}
          <PartnerFormFields editing={editing} form={form} />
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
