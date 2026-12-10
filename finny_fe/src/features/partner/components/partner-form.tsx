import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { Button, buttonVariants, Callout } from '@mindra-ui';

import { PartnerFormFields } from './partner-form-fields';
import styles from './partner-form.module.css';
import { PartnerSectionCard } from './partner-section-card';

import type { TPartnerFormInput } from '../schemas';
import type { TPartnerFormApi } from '../use-partner-form';

interface IPartnerFormProps {
  form: TPartnerFormApi;
  /** The code of a saved partner changes only through an approved code change (design 4.10). */
  isCodeLocked?: boolean;
  isSaving: boolean;
  /** Translated reason the last save failed, when no field explains it. */
  errorText?: string;
  /** Where "Hủy" leads. */
  cancelTo: string;
  onSubmit: (input: TPartnerFormInput) => void;
}

/** Brings the reason of a failed save into view: the button that failed sits below the card. */
const showOnScreen = (node: HTMLDivElement | null): void => {
  node?.scrollIntoView?.({ block: 'nearest' });
};

/** Card "Thông tin đối tác" of design 4.2, for a new partner and for one being edited. */
export const PartnerForm = ({
  form,
  isCodeLocked = false,
  isSaving,
  errorText,
  cancelTo,
  onSubmit,
}: IPartnerFormProps) => {
  const { t } = useTranslation('partner');

  return (
    <form noValidate onSubmit={form.handleSubmit(onSubmit)}>
      <PartnerSectionCard note={t('form.requiredNote')} title={t('form.cardTitle')}>
        {errorText ? (
          <Callout ref={showOnScreen} title={t('form.saveFailed')} tone="destructive">
            {errorText}
          </Callout>
        ) : null}
        <PartnerFormFields form={form} isCodeLocked={isCodeLocked} />
        <div className={styles.actions}>
          <Link className={buttonVariants({ variant: 'outline' })} to={cancelTo}>
            {t('form.cancel')}
          </Link>
          <Button disabled={isSaving} type="submit">
            {isSaving ? t('form.saving') : t('form.save')}
          </Button>
        </div>
      </PartnerSectionCard>
    </form>
  );
};
