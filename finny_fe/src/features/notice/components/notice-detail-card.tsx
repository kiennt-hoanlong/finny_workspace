import { composeLarkOpenPath } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { Button, buttonVariants, Card, cn } from '@mindra-ui';

import { findNoticeTodo, formatNoticeTime } from '../format';
import { NoticeStatusBadge } from './notice-status-badge';
import styles from './notice.module.css';

import type { INoticeDetail, INoticeListItem } from '@finny/shared';
import type { ReactNode } from 'react';

interface INoticeDetailCardProps {
  notice: INoticeDetail;
  onResend: (notice: INoticeListItem) => void;
}

/**
 * "Chi tiết thông báo": every stored field of a notice (FIN-04 UC-01, "Thông tin lưu"), and for a
 * failed one "Việc cần làm" (UC-02, step 3). Nothing here edits or deletes.
 */
export const NoticeDetailCard = ({ notice, onResend }: INoticeDetailCardProps) => {
  const { t } = useTranslation('notice');
  const none = t('none');
  const todo = findNoticeTodo(notice, t);
  const fields: [label: string, value: ReactNode][] = [
    [t('detail.recipient'), notice.recipientName],
    [t('detail.sentByRole'), notice.sentByRoleName ?? none],
    [t('detail.company'), notice.companyName ?? none],
    [t('detail.group'), t(`group.${notice.group}`)],
    [t('detail.eventKey'), notice.eventKey],
    [t('detail.noticeTitle'), notice.title],
    [t('detail.body'), notice.body],
    [t('detail.record'), notice.recordLabel ?? none],
    [t('detail.channel'), t('detail.channelLark')],
    [t('detail.status'), <NoticeStatusBadge key="status" status={notice.status} />],
    [t('detail.autoRetries'), notice.autoRetries],
    ...(notice.firstSilentAt
      ? [[t('detail.firstSilentAt'), formatNoticeTime(notice.firstSilentAt, t)] as [string, string]]
      : []),
    [t('detail.sentAt'), formatNoticeTime(notice.sentAt, t)],
    [t('detail.messageId'), notice.providerMessageId ?? none],
    [t('detail.reason'), notice.reason ? t(`reason.${notice.reason}`) : none],
    [t('detail.readAt'), formatNoticeTime(notice.readAt, t)],
    [t('detail.createdAt'), formatNoticeTime(notice.createdAt, t)],
    [t('detail.larkAccount'), notice.larkAccount ?? none],
  ];

  return (
    <Card className={styles.detailCard}>
      <header className={styles.cardHeader}>
        <h2 className={cn(styles.cardTitle, 'mindra-text-base-semibold')}>{t('detail.title')}</h2>
        <span className={cn(styles.cardNote, 'mindra-text-xs-regular')}>
          {notice.companyName
            ? t('detail.recipientAt', {
                recipient: notice.recipientName,
                company: notice.companyName,
              })
            : notice.recipientName}
        </span>
      </header>
      <div className={styles.detailBody}>
        <dl className={styles.fields}>
          {fields.map(([label, value]) => (
            <div key={label} className={styles.field}>
              <dt className={cn(styles.fieldLabel, 'mindra-text-xs-regular')}>{label}</dt>
              <dd className={cn(styles.fieldValue, 'mindra-text-sm-medium')}>{value}</dd>
            </div>
          ))}
          {todo ? (
            <div className={cn(styles.field, styles.wideField)}>
              <dt className={cn(styles.fieldLabel, 'mindra-text-xs-regular')}>
                {t('detail.todo')}
              </dt>
              <dd className={cn(styles.fieldValue, 'mindra-text-sm-medium')}>{todo}</dd>
            </div>
          ) : null}
        </dl>
        {notice.recordLabel !== null || notice.canResend ? (
          <div className={styles.detailActions}>
            {notice.recordLabel !== null ? (
              <Link
                className={buttonVariants({ variant: 'outline' })}
                to={composeLarkOpenPath(notice.id)}
              >
                {t('detail.openInFinny')}
              </Link>
            ) : null}
            {notice.canResend ? (
              <Button disabled={notice.isBeingSent} onClick={() => onResend(notice)}>
                {t('list.resend')}
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
    </Card>
  );
};
