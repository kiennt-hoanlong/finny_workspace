import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { Button, Callout } from '@mindra-ui';

import { getProfileErrorTextKey } from '../format';
import { useEndMySessionMutation } from '../hooks';
import { EndSessionDialog } from './end-session-dialog';
import { ProfileCard } from './profile-card';
import { ProfileSessionTable } from './profile-session-table';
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
    if (!asked) return;
    // Another session may be asked about by the time this one has ended.
    mutate(asked.id, { onSettled: () => setAsked((now) => (now === asked ? null : now)) });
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
      <ProfileSessionTable
        sessions={sessions}
        renderAction={(session) => (
          <Button onClick={() => setAsked(session)} size="sm" variant="outline">
            {t('sessions.end')}
          </Button>
        )}
      />
      <EndSessionDialog
        isPending={isPending}
        onCancel={() => setAsked(null)}
        onConfirm={handleConfirm}
        session={asked}
      />
    </ProfileCard>
  );
};
