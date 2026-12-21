import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { usePermission } from '@/features/access';
import { Button, buttonVariants, Callout } from '@mindra-ui';

/** Said above the cards to who may save a draft but not post it. */
export const CreateOnlyNotice = () => {
  const { t } = useTranslation('journal');
  if (usePermission(EAuditModule.Fin13, EPermissionAction.Post)) return null;
  return (
    <Callout title={t('entryForm.createOnly.title')} tone="info">
      {t('entryForm.createOnly.body')}
    </Callout>
  );
};

interface IEntryFormActionsProps {
  /** Where "Hủy" leads. */
  cancelTo: string;
  isBusy: boolean;
  onSaveAndPost: () => void;
}

/**
 * "Hủy", "Lưu và ghi sổ" for who may post, and "Lưu nháp", which sends the form (design 4.2).
 */
export const EntryFormActions = ({ cancelTo, isBusy, onSaveAndPost }: IEntryFormActionsProps) => {
  const { t } = useTranslation('journal');
  const canPost = usePermission(EAuditModule.Fin13, EPermissionAction.Post);
  return (
    <>
      <Link className={buttonVariants({ variant: 'outline' })} to={cancelTo}>
        {t('entryForm.actions.cancel')}
      </Link>
      {canPost ? (
        <Button disabled={isBusy} onClick={onSaveAndPost} variant="outline">
          {t('entryForm.actions.saveAndPost')}
        </Button>
      ) : null}
      <Button disabled={isBusy} type="submit">
        {t('entryForm.actions.saveDraft')}
      </Button>
    </>
  );
};
