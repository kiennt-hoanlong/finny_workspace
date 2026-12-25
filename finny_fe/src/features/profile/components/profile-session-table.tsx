import { useTranslation } from 'react-i18next';

import { Badge, DataGrid, GridBody, GridCell, GridHead, GridHeaderCell, GridRow } from '@mindra-ui';

import { formatProfileTime, formatSessionDevice, SESSION_DEVICE_LABEL_KEYS } from '../format';
import styles from './profile.module.css';

import type { IProfileSession } from '@finny/shared';
import type { ReactNode } from 'react';

interface IProfileSessionTableProps {
  sessions: IProfileSession[];
  /** What a session other than the one in use may be given; nothing where the list only shows. */
  renderAction?: (session: IProfileSession) => ReactNode;
}

/** The table of "Các phiên đang mở của mình" (Figma 673:109318); the session in use is marked. */
export const ProfileSessionTable = ({ sessions, renderAction }: IProfileSessionTableProps) => {
  const { t } = useTranslation('profile');

  return (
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
                {formatSessionDevice(t(SESSION_DEVICE_LABEL_KEYS[session.device]), session.browser)}
              </GridCell>
              <GridCell>{session.ip}</GridCell>
              <GridCell>{formatProfileTime(session.startedAt)}</GridCell>
              <GridCell>{formatProfileTime(session.endsBy)}</GridCell>
              <GridCell type="status">
                {session.isCurrent ? (
                  <Badge variant="info">{t('sessions.current')}</Badge>
                ) : (
                  renderAction?.(session)
                )}
              </GridCell>
            </GridRow>
          ))}
        </GridBody>
      </DataGrid>
    </div>
  );
};
