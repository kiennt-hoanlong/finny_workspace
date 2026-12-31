import { ENoticeOpening } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { APP_PATHS } from '@/constants';
import { isApiError } from '@/lib';
import { AlertTriangleIcon, buttonVariants, cn } from '@mindra-ui';

import { useNoticeOpening } from '../use-notice-opening';
import styles from './notice.module.css';

import type { INoticeReadProps } from '../types';

/** "Đối tác DT00200" as a sentence names it: the kind of record without its capital (E8). */
const lowerFirst = (text: string): string => text.charAt(0).toLocaleLowerCase('vi') + text.slice(1);

interface INoticeOpeningProps extends INoticeReadProps {
  noticeId: string;
}

/**
 * Where a button "Mở trong Finny" of a Lark message leads (FIN-04 UC-01 step 6; Figma 1657:11404,
 * 1657:11419). The record opens by itself. Someone who may not see it, or a record that is gone,
 * gets a screen that stays, with no data and "Về Trang chủ": it does not lead home on its own.
 */
export const NoticeOpening = ({ noticeId, loading, renderError }: INoticeOpeningProps) => {
  const { t } = useTranslation('notice');
  const { blocked, error, retry } = useNoticeOpening(noticeId);

  if (error) {
    return renderError({
      onRetry: retry,
      requestId: isApiError(error) ? error.requestId : undefined,
      error,
    });
  }
  if (!blocked) return loading;

  const isGone = blocked.result === ENoticeOpening.Gone;
  return (
    <section className={styles.blocked}>
      <p className={cn(styles.blockedCrumb, 'mindra-text-sm-regular')}>{t('opening.crumb')}</p>
      <div className={styles.blockedBody} role="alert">
        <AlertTriangleIcon aria-hidden="true" className={styles.blockedIcon} />
        <h1 className={cn(styles.blockedTitle, 'mindra-text-base-semibold')}>
          {isGone
            ? t('opening.gone', { record: lowerFirst(blocked.recordLabel ?? '') })
            : t('opening.forbidden')}
        </h1>
        <p className={cn(styles.blockedText, 'mindra-text-sm-regular')}>
          {isGone ? t('opening.goneAction') : t('opening.forbiddenAction')}
        </p>
        <Link className={buttonVariants({ variant: 'ghost' })} to={APP_PATHS.overview}>
          {t('opening.home')}
        </Link>
      </div>
    </section>
  );
};
