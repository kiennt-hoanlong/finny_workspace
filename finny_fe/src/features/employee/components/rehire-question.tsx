import { EEmployeeWarning } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { formatIsoAsVnDate } from '@mindra-ui';

import { ConfirmDialog } from './confirm-dialog';

import type { IWarningAsked } from '../types';

interface IRehireQuestionProps {
  warning: IWarningAsked | null;
  isPending: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

/** What "Làm việc lại" asks before a record works again at once (step 2, QT-23.4a e). */
export const RehireQuestion = ({ warning, ...dialog }: IRehireQuestionProps) => {
  const { t } = useTranslation('employee');
  const [code = '', date = ''] = warning?.mentions ?? [];
  const isMistaken = warning?.code === EEmployeeWarning.ResignationMistaken;
  return (
    <ConfirmDialog
      {...dialog}
      confirmLabel={t(isMistaken ? 'action.bringBack' : 'action.rehire')}
      error={null}
      isOpen={warning !== null}
      title={t(isMistaken ? 'rehire.mistakenTitle' : 'action.rehire')}
      message={
        isMistaken
          ? t('warning.RESIGNATION_MISTAKEN', { code, date: formatIsoAsVnDate(date) })
          : t('warning.REHIRE_TAKES_EFFECT', { code })
      }
    />
  );
};
