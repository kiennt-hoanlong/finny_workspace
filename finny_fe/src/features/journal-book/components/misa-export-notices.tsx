import { EMisaExportBlockerCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import {
  Button,
  Callout,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  formatIsoAsVnDate,
  LockIcon,
} from '@mindra-ui';

import styles from './misa-export.module.css';

import type { IMisaExportBlocker } from '@finny/shared';
import type { ReactNode } from 'react';

const LOCK_SIZE = 20;

interface IMisaRefusalDialogProps {
  title: string;
  children: ReactNode;
  onClose: () => void;
}

/** A dialog that says why nothing was made, with only "Đóng" (Figma 1475:260231, 1475:258993). */
const MisaRefusalDialog = ({ title, children, onClose }: IMisaRefusalDialogProps) => {
  const { t } = useTranslation('journalBook');
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogHeader>
        <LockIcon className={styles.lock} size={LOCK_SIZE} />
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription className={styles.lines}>{children}</DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <Button onClick={onClose} type="button" variant="outline">
          {t('misa.close')}
        </Button>
      </DialogFooter>
    </Dialog>
  );
};

/** 11c "Chưa xuất được sang MISA": one line for each account whose MISA rule is not settled. */
export const MisaBlockedDialog = ({
  blockers,
  onClose,
}: {
  blockers: readonly IMisaExportBlocker[];
  onClose: () => void;
}) => {
  const { t } = useTranslation('journalBook');
  const lineOf = ({ code, accountCode, postingDate }: IMisaExportBlocker): string =>
    code === EMisaExportBlockerCode.AccountRuleMissing
      ? t('misa.ruleMissing', {
          account: accountCode,
          date: postingDate ? formatIsoAsVnDate(postingDate) : '',
        })
      : t('misa.mappingUnconfirmed', { account: accountCode });

  return (
    <MisaRefusalDialog onClose={onClose} title={t('misa.blockedTitle')}>
      {blockers.map((blocker) => (
        // An account is named once for each reason.
        <span key={`${blocker.code}-${blocker.accountCode ?? ''}`}>{lineOf(blocker)}</span>
      ))}
    </MisaRefusalDialog>
  );
};

/** 11d "Không có gì để xuất": every entry of the period is in an export already. */
export const MisaNothingNewDialog = ({
  period,
  onClose,
}: {
  period: string;
  onClose: () => void;
}) => {
  const { t } = useTranslation('journalBook');
  return (
    <MisaRefusalDialog onClose={onClose} title={t('misa.nothingNewTitle')}>
      {t('misa.nothingNew', { period })}
    </MisaRefusalDialog>
  );
};

interface IMisaQuestionProps {
  period: string;
  /** The export or its file is on its way: both buttons wait. */
  isPending: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

/** 11e "Kỳ nhập bù" (Figma 1475:260840): MISA holds the period already; it does not stop the export. */
export const MisaCatchUpDialog = ({
  period,
  isPending,
  onConfirm,
  onClose,
}: IMisaQuestionProps) => {
  const { t } = useTranslation('journalBook');
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogHeader>
        <DialogTitle>{t('misa.catchUpTitle')}</DialogTitle>
        <DialogDescription>{t('misa.catchUp', { period })}</DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <Button disabled={isPending} onClick={onClose} type="button" variant="outline">
          {t('misa.catchUpCancel')}
        </Button>
        <Button disabled={isPending} onClick={onConfirm} type="button">
          {t('misa.catchUpConfirm')}
        </Button>
      </DialogFooter>
    </Dialog>
  );
};

/** The export is made and its file did not arrive: fetch the file again, not the export. */
export const MisaDownloadFailedDialog = ({
  period,
  isPending,
  onConfirm,
  onClose,
}: IMisaQuestionProps) => {
  const { t } = useTranslation('journalBook');
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogHeader>
        <DialogTitle>{t('misa.title')}</DialogTitle>
        <DialogDescription>{t('misa.description')}</DialogDescription>
      </DialogHeader>
      <Callout title={t('misa.downloadFailed', { period })} tone="destructive" />
      <DialogFooter>
        <Button disabled={isPending} onClick={onClose} type="button" variant="outline">
          {t('misa.close')}
        </Button>
        <Button disabled={isPending} onClick={onConfirm} type="button">
          {t('misa.retryDownload')}
        </Button>
      </DialogFooter>
    </Dialog>
  );
};
