import { useTranslation } from 'react-i18next';

import { LarkLinkMessageDialog, UnlinkDialog } from '@/features/lark-link';

import type { useRemoveLarkLink } from '../use-remove-lark-link';

interface IRemoveLarkLinkDialogsProps {
  /** Whose link it is. */
  name: string;
  removal: ReturnType<typeof useRemoveLarkLink>;
}

/**
 * The boxes of "Gỡ liên kết Lark" (FIN-01 UC 4.5): the question, with the choice to sign Lark out
 * on phones, and the box that tells what went wrong or is left to do.
 */
export const RemoveLarkLinkDialogs = ({ name, removal }: IRemoveLarkLinkDialogsProps) => {
  const { t } = useTranslation('user');

  return (
    <>
      <UnlinkDialog
        confirmLabel={t('larkLink.confirm')}
        isOpen={removal.isAsked}
        isPending={removal.isPending}
        note={removal.note}
        onCancel={removal.cancel}
        onConfirm={removal.confirm}
        question={t('larkLink.question', { name })}
      />
      <LarkLinkMessageDialog message={removal.message} onClose={removal.dismiss} />
    </>
  );
};
