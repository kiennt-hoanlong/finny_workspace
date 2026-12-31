import { useTranslation } from 'react-i18next';

import { cn, GridCell, GridCheckboxCell, GridRow } from '@mindra-ui';

import { formatNoticeTime } from '../format';
import { NoticeStatusBadge } from './notice-status-badge';
import styles from './notice.module.css';

import type { INoticeListItem } from '@finny/shared';

import type { INoticeRowActions, INoticeSelection } from '../types';

interface INoticeRowProps extends INoticeRowActions {
  notice: INoticeListItem;
  selection: INoticeSelection;
  /** The table has the columns of the marks and of "Gửi lại". */
  hasResendCells: boolean;
}

/**
 * One notice of the list (FIN-04 UC-02, "Danh sách thông báo"). The whole row opens its details.
 * Only a failed notice the viewer may send again has a checkbox and "Gửi lại"; both are dimmed
 * while a send of it is under way (A2).
 */
export const NoticeRow = ({
  notice,
  selection,
  hasResendCells,
  openId,
  onOpen,
  onResend,
}: INoticeRowProps) => {
  const { t } = useTranslation('notice');
  const createdAt = formatNoticeTime(notice.createdAt, t);
  const named = { recipient: notice.recipientName, time: createdAt };

  return (
    <GridRow className={styles.row} isSelected={notice.id === openId}>
      {notice.canResend ? (
        <GridCheckboxCell
          checked={selection.isSelected(notice.id)}
          disabled={notice.isBeingSent}
          label={t('list.select', named)}
          onChange={() => selection.toggle(notice.id)}
        />
      ) : null}
      {hasResendCells && !notice.canResend ? <GridCell type="checkbox" /> : null}
      <GridCell className={styles.moment}>
        <button
          aria-label={t('list.open', named)}
          className={cn(styles.open, 'mindra-text-sm-regular')}
          onClick={() => onOpen(notice.id)}
          type="button"
        >
          {createdAt}
        </button>
      </GridCell>
      <GridCell>{notice.recipientName}</GridCell>
      <GridCell>{notice.companyName ?? t('none')}</GridCell>
      <GridCell>
        {t('list.groupTitle', { group: t(`group.${notice.group}`), title: notice.title })}
      </GridCell>
      <GridCell type="status">
        <NoticeStatusBadge status={notice.status} />
      </GridCell>
      <GridCell>{notice.reason ? t(`reason.${notice.reason}`) : t('none')}</GridCell>
      <GridCell className={styles.moment}>{formatNoticeTime(notice.sentAt, t)}</GridCell>
      <GridCell className={styles.moment}>{formatNoticeTime(notice.readAt, t)}</GridCell>
      {hasResendCells ? (
        <GridCell type="actions">
          {notice.canResend ? (
            <button
              aria-label={t('list.resendOf', named)}
              className={cn(styles.resend, 'mindra-text-sm-medium')}
              disabled={notice.isBeingSent}
              type="button"
              onClick={() => {
                onOpen(notice.id);
                onResend(notice);
              }}
            >
              {t('list.resend')}
            </button>
          ) : null}
        </GridCell>
      ) : null}
    </GridRow>
  );
};
