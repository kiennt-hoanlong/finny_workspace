import { useTranslation } from 'react-i18next';

import { useFocusAfterSend, useHoldEscape } from '@/lib';
import {
  Button,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

import { joinNames } from '../voucher-type-view';
import styles from './voucher-type.module.css';

import type { IMissingRegulation, TRegulationChoice } from '../types';

interface IRegulationMissingDialogProps {
  missing: IMissingRegulation;
  isPending: boolean;
  onChoose: (choice: TRegulationChoice) => void;
}

/** Keeps the dialog open: both buttons save, so one of them must be chosen. */
const stayOpen = (): void => {};

/**
 * 3b (QT-45 b; Figma 752:29557): a custom form with no regulation on vouchers. The companies the
 * user may view are named, the others counted ("Hoàn Long và 1 công ty khác"). A choice dialog
 * (FIN-01 mục 6 dòng 19 d, f): Esc does not close it, "Khai báo quy chế" or "Vẫn lưu" must be
 * pressed, and either saves. A save that fails closes it, and the form says why.
 */
export const RegulationMissingDialog = ({
  missing,
  isPending,
  onChoose,
}: IRegulationMissingDialogProps) => {
  const { t } = useTranslation('voucherType');
  useHoldEscape(true);
  const { otherCount, companyNames } = missing;
  const names = joinNames(companyNames, t('list.separator'), t('list.and'));
  const companies =
    otherCount > 0 ? t('dialog.regulationOthers', { names, count: otherCount }) : names;
  const text =
    companyNames.length > 0
      ? t('dialog.regulationNamed', { companies })
      : t('dialog.regulationGeneral');
  useFocusAfterSend(isPending);

  return (
    <Dialog open className={styles.dialog} onOpenChange={stayOpen}>
      <DialogHeader>
        <DialogTitle>{t('dialog.regulationTitle')}</DialogTitle>
        <DialogDescription>{text}</DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <Button disabled={isPending} onClick={() => onChoose('declare')} variant="outline">
          {t('action.declareRegulation')}
        </Button>
        <Button disabled={isPending} onClick={() => onChoose('saveAnyway')}>
          {t('action.saveAnyway')}
        </Button>
      </DialogFooter>
    </Dialog>
  );
};
