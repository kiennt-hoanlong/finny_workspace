import { ESessionState } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import {
  cn,
  DataGrid,
  GridActionsCell,
  GridBody,
  GridCell,
  GridHead,
  GridHeaderCell,
  GridRow,
  MenuItem,
} from '@mindra-ui';

import { formatReviewDateTime, formatReviewTime } from '../format';
import styles from './access-review.module.css';
import { SessionStateBadge } from './session-state-badge';
import { useSessionLabels } from './use-session-labels';

import type { IReviewSession } from '@finny/shared';

export interface ISessionRowsProps {
  sessions: IReviewSession[];
  onEnd: (session: IReviewSession) => void;
  className?: string;
}

/** Only an open session the viewer may end has "Kết thúc" (K1a, K1b). */
export const canEndSession = (session: IReviewSession): boolean =>
  session.canEnd && session.state === ESessionState.Open;

/**
 * The sessions tab (UC 4.12; Bảng 3.8; Figma 736:309190). A tablet keeps the user, the device,
 * the latest end and "Kết thúc" (Figma 736:309535).
 */
export const SessionTable = ({ sessions, onEnd, className }: ISessionRowsProps) => {
  const { t } = useTranslation('accessReview');
  const labels = useSessionLabels();

  return (
    <DataGrid className={cn(styles.table, className)}>
      <GridHead>
        <GridRow>
          <GridHeaderCell>{t('sessions.column.user')}</GridHeaderCell>
          <GridHeaderCell>{t('sessions.column.device')}</GridHeaderCell>
          <GridHeaderCell className={styles.wideOnly}>{t('sessions.column.ip')}</GridHeaderCell>
          <GridHeaderCell className={styles.wideOnly}>
            {t('sessions.column.company')}
          </GridHeaderCell>
          <GridHeaderCell className={styles.wideOnly}>
            {t('sessions.column.startedAt')}
          </GridHeaderCell>
          <GridHeaderCell className={styles.wideOnly}>
            {t('sessions.column.lastActivityAt')}
          </GridHeaderCell>
          <GridHeaderCell>{t('sessions.column.endsBy')}</GridHeaderCell>
          <GridHeaderCell className={styles.wideOnly}>{t('sessions.column.state')}</GridHeaderCell>
          <GridHeaderCell aria-label={t('sessions.column.actions')} />
        </GridRow>
      </GridHead>
      <GridBody>
        {sessions.map((session) => (
          <GridRow key={session.id}>
            <GridCell>{labels.getUser(session)}</GridCell>
            <GridCell>{labels.getDevice(session)}</GridCell>
            <GridCell className={styles.wideOnly}>{session.ip}</GridCell>
            <GridCell className={styles.wideOnly}>{labels.getCompany(session)}</GridCell>
            <GridCell className={styles.wideOnly}>
              {formatReviewDateTime(session.startedAt)}
            </GridCell>
            <GridCell className={styles.wideOnly}>
              {formatReviewTime(session.lastActivityAt)}
            </GridCell>
            <GridCell>{formatReviewTime(session.endsBy)}</GridCell>
            <GridCell className={styles.wideOnly} type="status">
              <SessionStateBadge state={session.state} />
            </GridCell>
            {canEndSession(session) ? (
              <GridActionsCell
                label={t('sessions.end')}
                menuLabel={t('sessions.endMenu', { name: session.userName })}
              >
                <MenuItem onSelect={() => onEnd(session)}>{t('sessions.endSession')}</MenuItem>
              </GridActionsCell>
            ) : (
              <GridCell />
            )}
          </GridRow>
        ))}
      </GridBody>
    </DataGrid>
  );
};
