import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import {
  Badge,
  Button,
  Callout,
  DataGrid,
  GridBody,
  GridCell,
  GridHead,
  GridHeaderCell,
  GridRow,
} from '@mindra-ui';

import {
  formatProfileTime,
  formatSessionDevice,
  getProfileErrorTextKey,
  SESSION_DEVICE_LABEL_KEYS,
} from '../format';
import { useEndMySessionMutation } from '../hooks';
import { EndSessionDialog } from './end-session-dialog';
import { ProfileCard } from './profile-card';
import styles from './profile.module.css';

import type { IProfileSession } from '@finny/shared';

/**
 * "Các phiên đang mở của mình" (FIN-01 UC 4.2, step 4; Figma 673:109318). Every session but the
 * one in use can be ended, after a question that names its device and address.
 */
export const ProfileSessions = ({ sessions }: { sessions: IProfileSession[] }) => {
  const { t } = useTranslation(['profile', 'common']);
  const [asked, setAsked] = useState<IProfileSession | null>(null);
  const { mutate, isPending, isSuccess, error } = useEndMySessionMutation();

  const handleConfirm = (): void => {
    if (asked) mutate(asked.id, { onSettled: () => setAsked(null) });
  };

  return (
    <ProfileCard title={t('sessions.title')}>
      {isSuccess ? (
        <Callout className={styles.notice} title={t('sessions.ended')} tone="success" />
      ) : null}
      {error ? (
        <Callout
          className={styles.notice}
          title={t(getProfileErrorTextKey(error))}
          tone="destructive"
        />
      ) : null}
      <div className={styles.tableScroll}>
        <DataGrid>
          <GridHead>
            <GridRow>
              <GridHeaderCell>{t('sessions.device')}</GridHeaderCell>
              <GridHeaderCell>{t('sessions.ip')}</GridHeaderCell>
              <GridHeaderCell>{t('sessions.startedAt')}</GridHeaderCell>
              <GridHeaderCell>{t('sessions.endsBy')}</GridHeaderCell>
              <GridHeaderCell>{t('sessions.action')}</GridHeaderCell>
            </GridRow>
          </GridHead>
          <GridBody>
            {sessions.map((session) => (
              <GridRow key={session.id}>
                <GridCell>
                  {formatSessionDevice(
                    t(SESSION_DEVICE_LABEL_KEYS[session.device]),
                    session.browser,
                  )}
                </GridCell>
                <GridCell>{session.ip}</GridCell>
                <GridCell>{formatProfileTime(session.startedAt)}</GridCell>
                <GridCell>{formatProfileTime(session.endsBy)}</GridCell>
                <GridCell type="status">
                  {session.isCurrent ? (
                    <Badge variant="info">{t('sessions.current')}</Badge>
                  ) : (
                    <Button onClick={() => setAsked(session)} size="sm" variant="outline">
                      {t('sessions.end')}
                    </Button>
                  )}
                </GridCell>
              </GridRow>
            ))}
          </GridBody>
        </DataGrid>
      </div>
      <EndSessionDialog
        isPending={isPending}
        onCancel={() => setAsked(null)}
        onConfirm={handleConfirm}
        session={asked}
      />
    </ProfileCard>
  );
};
