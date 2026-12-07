import { IconButton, Popover } from '../../components';
import { BellIcon } from '../../icons';
import { cn } from '../../utils';
import styles from './app-header-notifications.module.css';
import headerStyles from './app-header.module.css';

export interface IAppHeaderNotification {
  id: string;
  title: string;
  description?: string;
  /** e.g. "5 phút trước". */
  time: string;
  isUnread?: boolean;
}

interface IAppHeaderNotificationsProps {
  /** Name of the bell button, e.g. "Thông báo" (may add the unread count). */
  label: string;
  /** Title of the popover, e.g. "Thông báo". */
  title: string;
  notifications: IAppHeaderNotification[];
  /** Read out for the dot of an unread notification, e.g. "Chưa đọc". */
  unreadLabel: string;
  /** Shown when there is no notification. */
  emptyText: string;
  markAllReadLabel: string;
  onMarkAllRead: () => void;
  viewAllLabel: string;
  onViewAll: () => void;
  /** Makes each notification a button. */
  onNotificationClick?: (id: string) => void;
}

const NotificationBody = ({
  notification,
  unreadLabel,
}: {
  notification: IAppHeaderNotification;
  unreadLabel: string;
}) => (
  <>
    {notification.isUnread ? (
      <span aria-label={unreadLabel} className={styles.unread} role="img" />
    ) : (
      <span aria-hidden="true" className={styles.read} />
    )}
    <span className={styles.body}>
      <span className={styles.itemTitle}>{notification.title}</span>
      {notification.description ? (
        <span className={styles.meta}>{notification.description}</span>
      ) : null}
      <span className={styles.meta}>{notification.time}</span>
    </span>
  </>
);

/**
 * Figma "Notification Trigger" + "Popover / Thông báo": a ghost bell, dotted while something
 * is unread, opening the latest notifications with "mark as read" and "view all".
 */
export const AppHeaderNotifications = ({
  label,
  title,
  notifications,
  unreadLabel,
  emptyText,
  markAllReadLabel,
  onMarkAllRead,
  viewAllLabel,
  onViewAll,
  onNotificationClick,
}: IAppHeaderNotificationsProps) => {
  const hasUnread = notifications.some((notification) => notification.isUnread);
  return (
    <Popover
      align="end"
      className={cn(headerStyles.popup, styles.panel)}
      label={title}
      trigger={
        <IconButton
          aria-label={label}
          className={styles.bell}
          data-unread={hasUnread || undefined}
          variant="ghost"
        >
          <BellIcon />
        </IconButton>
      }
    >
      <div className={styles.header}>
        <span className={styles.title}>{title}</span>
        <button className={styles.headerLink} onClick={onMarkAllRead} type="button">
          {markAllReadLabel}
        </button>
      </div>
      {notifications.length > 0 ? (
        <ul className={styles.list}>
          {notifications.map((notification) => (
            <li key={notification.id} className={styles.item}>
              {onNotificationClick ? (
                <button
                  className={styles.itemButton}
                  onClick={() => onNotificationClick(notification.id)}
                  type="button"
                >
                  <NotificationBody notification={notification} unreadLabel={unreadLabel} />
                </button>
              ) : (
                <div className={styles.itemContent}>
                  <NotificationBody notification={notification} unreadLabel={unreadLabel} />
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.empty}>{emptyText}</p>
      )}
      <div className={styles.footer}>
        <button className={styles.footerLink} onClick={onViewAll} type="button">
          {viewAllLabel}
        </button>
      </div>
    </Popover>
  );
};
