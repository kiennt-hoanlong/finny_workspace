import { ENoticeReason } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useNoticeResend } from '../use-notice-resend';
import { NoticeDetail } from './notice-detail';
import { NoticeList } from './notice-list';
import { ResendQuestionDialog } from './resend-question-dialog';
import { ResendResultDialog } from './resend-result-dialog';

import type { INoticeReadProps } from '../types';

/**
 * The list, the details of the open row under it, and "Gửi lại" of one notice, which both offer
 * (FIN-04 UC-02, steps 3 to 6).
 */
export const NoticeBoard = (read: INoticeReadProps) => {
  const { t } = useTranslation('notice');
  const resend = useNoticeResend();
  const { asked } = resend;

  return (
    <>
      <NoticeList {...read} onResend={resend.ask} />
      <NoticeDetail {...read} onResend={resend.ask} />
      <ResendQuestionDialog
        isOpen={asked !== null}
        isPending={resend.isPending}
        onCancel={resend.cancel}
        onConfirm={resend.confirm}
        question={t('resend.askOne')}
        doubts={[
          ...(asked?.lostRoleName ? [t('resend.lostRole', { role: asked.lostRoleName })] : []),
          ...(asked?.reason === ENoticeReason.DeliveryUnknown ? [t('resend.maybeReceived')] : []),
        ]}
      />
      <ResendResultDialog onClose={resend.dismiss} result={resend.result} />
    </>
  );
};
