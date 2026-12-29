import { useState } from 'react';

import { EAuditModule, EBooksVersion, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useWritePermission } from '@/features/access';
import { useMisaPeriods } from '@/features/journal-book';
import { Button } from '@mindra-ui';

import { MisaClosingDialog } from './misa-closing-dialog';

/**
 * "Chốt version MISA" at the head of "Sổ Nhật ký chung" (UC 4.19 bước 1; Figma 1680:304637), while
 * it shows that version: for whoever may export to MISA (1a), at an active company.
 */
export const MisaClosingButton = () => {
  const { t } = useTranslation('misaVersion');
  const misa = useMisaPeriods();
  const canClose = useWritePermission(EAuditModule.Fin02, EPermissionAction.Export);
  const [isOpen, setIsOpen] = useState(false);

  if (misa?.version !== EBooksVersion.Misa || misa.periods.length === 0) return null;
  return (
    <>
      {misa.canExport && canClose ? (
        <Button onClick={() => setIsOpen(true)}>{t('closing.open')}</Button>
      ) : null}
      {isOpen ? (
        <MisaClosingDialog
          defaultPeriodId={misa.currentPeriodId}
          onClose={() => setIsOpen(false)}
          periods={misa.periods}
        />
      ) : null}
    </>
  );
};
