import { useTranslation } from 'react-i18next';

import {
  Button,
  cn,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

import { composeLinkQuestion } from '../format';
import styles from './lark-link.module.css';

import type { ILarkLinkCandidate } from '@finny/shared';

interface ILinkConfirmDialogProps {
  /** The account Lark named; `null` keeps the box closed. */
  candidate: ILarkLinkCandidate | null;
  isPending: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

/**
 * FIN-04 UC-03, step 5: "Liên kết" for a first link or the account already matched, "Đổi liên kết"
 * when it replaces another one, which the old account and the CEO are then told about. The id of
 * the Lark account is on a line of its own.
 */
export const LinkConfirmDialog = ({
  candidate,
  isPending,
  onCancel,
  onConfirm,
}: ILinkConfirmDialogProps) => {
  const { t } = useTranslation('larkLink');
  const isChange = candidate?.replacesDisplayName != null;
  const confirmLabel = isChange ? t('action.changeLink') : t('action.link');

  return (
    <Dialog onOpenChange={onCancel} open={candidate !== null}>
      <DialogHeader>
        <DialogTitle className={styles.wrapText}>
          {candidate ? composeLinkQuestion(candidate, t) : null}
        </DialogTitle>
        {isChange ? (
          <DialogDescription className={styles.wrapText}>
            {t('confirm.changeNote')}
          </DialogDescription>
        ) : null}
        <p className={cn(styles.openId, 'mindra-text-xs-regular')}>
          {t('confirm.openId', { openId: candidate?.openId })}
        </p>
      </DialogHeader>
      <DialogFooter>
        <Button onClick={onCancel} variant="outline">
          {t('action.no')}
        </Button>
        <Button disabled={isPending} onClick={onConfirm}>
          {isPending ? t('action.working') : confirmLabel}
        </Button>
      </DialogFooter>
    </Dialog>
  );
};
