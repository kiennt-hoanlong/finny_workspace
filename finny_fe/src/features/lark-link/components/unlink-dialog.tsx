import { useId, useState } from 'react';

import { useTranslation } from 'react-i18next';

import {
  Button,
  Checkbox,
  cn,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

import styles from './lark-link.module.css';

interface IUnlinkQuestionProps {
  /** "Gỡ liên kết tài khoản Lark của <tên> (<email>)?". */
  question: string;
  /** What removing the link brings about. */
  note: string;
  /** The name of the button that removes: "Gỡ liên kết", "Gỡ liên kết Lark". */
  confirmLabel: string;
  isPending?: boolean;
  onCancel: () => void;
  /** Told whether "Đăng xuất Lark trên điện thoại" is ticked. */
  onConfirm: (shouldLogoutPhones: boolean) => void;
}

/** Lives only while the box is open, so the tick starts off each time (UC-03 A5). */
const UnlinkQuestion = ({
  question,
  note,
  confirmLabel,
  isPending = false,
  onCancel,
  onConfirm,
}: IUnlinkQuestionProps) => {
  const { t } = useTranslation('larkLink');
  const noteId = useId();
  const [shouldLogoutPhones, setShouldLogoutPhones] = useState(false);

  return (
    <>
      <DialogHeader>
        <DialogTitle className={styles.wrapText}>{question}</DialogTitle>
        <DialogDescription className={styles.wrapText}>{note}</DialogDescription>
      </DialogHeader>
      <div className={styles.option}>
        <label className={cn(styles.optionLabel, 'mindra-text-sm-medium')}>
          <Checkbox
            aria-describedby={noteId}
            checked={shouldLogoutPhones}
            onChange={(event) => setShouldLogoutPhones(event.target.checked)}
          />
          {t('unlink.logoutPhones')}
        </label>
        <p className={cn(styles.optionNote, 'mindra-text-xs-regular')} id={noteId}>
          {t('unlink.logoutPhonesNote')}
        </p>
      </div>
      <DialogFooter>
        <Button onClick={onCancel} variant="outline">
          {t('action.no')}
        </Button>
        <Button disabled={isPending} onClick={() => onConfirm(shouldLogoutPhones)}>
          {confirmLabel}
        </Button>
      </DialogFooter>
    </>
  );
};

/**
 * The question before a Lark link is removed, by its owner (FIN-04 UC-03 A5) or by an
 * administrator (FIN-01 "Luồng gỡ liên kết Lark"), with the choice to sign Lark out on phones.
 * The button keeps the main colour: the link can be made again.
 */
export const UnlinkDialog = ({
  isOpen,
  ...question
}: IUnlinkQuestionProps & { isOpen: boolean }) => (
  <Dialog onOpenChange={question.onCancel} open={isOpen}>
    {isOpen ? <UnlinkQuestion {...question} /> : null}
  </Dialog>
);
