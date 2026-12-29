import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';

import { usePermission } from '@/features/access';
import { Button, buttonVariants, Callout } from '@mindra-ui';

import { keepDraftList } from '../../config';

import type { TEntrySaveIntent } from './use-entry-save';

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
  /** The save under way: its button says so. */
  savingAs: TEntrySaveIntent | null;
  onSaveAndPost: () => void;
}

/**
 * "Hủy", "Lưu và ghi sổ" for who may post, and "Lưu nháp", which sends the form (design 4.2).
 * "Hủy" closes the form at once while nothing was typed; the guard above the page asks otherwise.
 */
export const EntryFormActions = ({
  cancelTo,
  isBusy,
  savingAs,
  onSaveAndPost,
}: IEntryFormActionsProps) => {
  const { t } = useTranslation('journal');
  const { state } = useLocation();
  const canPost = usePermission(EAuditModule.Fin13, EPermissionAction.Post);
  return (
    <>
      <Link
        className={buttonVariants({ variant: 'outline' })}
        state={keepDraftList(state)}
        to={cancelTo}
      >
        {t('entryForm.actions.cancel')}
      </Link>
      {canPost ? (
        <Button disabled={isBusy} onClick={onSaveAndPost} variant="outline">
          {t(savingAs === 'post' ? 'entryForm.actions.saving' : 'entryForm.actions.saveAndPost')}
        </Button>
      ) : null}
      <Button disabled={isBusy} type="submit">
        {t(savingAs === 'draft' ? 'entryForm.actions.saving' : 'entryForm.actions.saveDraft')}
      </Button>
    </>
  );
};
