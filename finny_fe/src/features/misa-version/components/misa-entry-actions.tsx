import { EBooksVersion, EMisaEntryAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';

import { keepMisaList, misaEntryEditPath } from '@/features/journal';
import { EntryPrintButton, useTraceBack } from '@/features/journal-book';
import { Button, buttonVariants } from '@mindra-ui';

import { useMisaEntryChoice } from './use-misa-entry-choice';

import type { IMisaEntryDetail } from '@finny/shared';

/**
 * What the reader may do with an entry in the MISA version (UC 4.18 bước 2, UC 4.20 bước 3; Figma
 * 3424:641189). Whoever reads it prints it, as it is in this version. The main button is "Sửa", or "Lấy theo version gốc" where there are two versions to choose from. "Hủy
 * bút toán", "Ghi đảo" and "Nhân bản" are of the original alone. "Quay lại" comes last, on a page a
 * trace opened: the page an edit leads back to is not one.
 */
export const MisaEntryActions = ({ detail }: { detail: IMisaEntryDetail }) => {
  const { t } = useTranslation(['misaVersion', 'journalBook']);
  const { state } = useLocation();
  const goBack = useTraceBack();
  const { isPending, keep, takeOriginal } = useMisaEntryChoice(detail);
  const may = (action: EMisaEntryAction): boolean => detail.allowedActions.includes(action);
  const mayEdit = may(EMisaEntryAction.Edit);

  return (
    <>
      <EntryPrintButton entryId={detail.entry.id} version={EBooksVersion.Misa} />
      {may(EMisaEntryAction.Keep) ? (
        <Button disabled={isPending} onClick={keep} variant="outline">
          {t('action.keep')}
        </Button>
      ) : null}
      {may(EMisaEntryAction.TakeOriginal) ? (
        <Button
          disabled={isPending}
          onClick={takeOriginal}
          variant={detail.original ? 'default' : 'outline'}
        >
          {t('action.takeOriginal')}
        </Button>
      ) : null}
      {mayEdit && isPending ? <Button disabled>{t('action.edit')}</Button> : null}
      {mayEdit && !isPending ? (
        <Link
          className={buttonVariants()}
          state={keepMisaList(state)}
          to={misaEntryEditPath(detail.entry.id)}
        >
          {t('action.edit')}
        </Link>
      ) : null}
      {goBack ? (
        <Button onClick={goBack} variant="outline">
          {t('journalBook:entry.back')}
        </Button>
      ) : null}
    </>
  );
};
