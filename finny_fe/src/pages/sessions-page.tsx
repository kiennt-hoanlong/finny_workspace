import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { ErrorState, ListSkeleton, PageTitle } from '@/components/common';
import { AdminTabs, PermissionGate } from '@/features/access';
import {
  LoginAttemptList,
  LoginAttemptToolbar,
  ReviewBreadcrumb,
  SessionList,
  SESSIONS_TABS,
  SessionToolbar,
  useSessionsParams,
} from '@/features/access-review';
import {
  Callout,
  cn,
  Select,
  SelectOption,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@mindra-ui';

import styles from './access-review-pages.module.css';

import type { ReactNode } from 'react';

import type { IReviewListErrorProps, TSessionsTab } from '@/features/access-review';

/** Placeholder rows while the first page of a tab loads. */
const LOADING_ROWS = 5;

const TAB_LABEL_KEYS = {
  sessions: 'sessions.sessionsTab',
  attempts: 'sessions.attemptsTab',
} as const satisfies Record<TSessionsTab, string>;

const TAB_DESCRIPTION_KEYS = {
  sessions: 'sessions.sessionsDescription',
  attempts: 'sessions.attemptsDescription',
} as const satisfies Record<TSessionsTab, string>;

const isSessionsTab = (value: string): value is TSessionsTab =>
  SESSIONS_TABS.some((tab) => tab === value);

const SessionsContent = () => {
  const { t } = useTranslation('accessReview');
  const [{ tab }, setParams] = useSessionsParams();

  const handleTabChange = (value: string): void => {
    if (isSessionsTab(value)) void setParams({ tab: value, page: null });
  };
  const loading = <ListSkeleton rows={LOADING_ROWS} />;
  const renderError = ({ onRetry, requestId, error }: IReviewListErrorProps) => (
    <ErrorState error={error} onRetry={onRetry} requestId={requestId} />
  );
  const panels: Record<TSessionsTab, ReactNode> = {
    sessions: (
      <>
        <SessionToolbar />
        <SessionList loading={loading} renderError={renderError} />
      </>
    ),
    attempts: (
      <>
        <LoginAttemptToolbar />
        <Callout title={t('attempts.notice')} tone="info">
          {t('attempts.noticeDetail')}
        </Callout>
        <LoginAttemptList loading={loading} renderError={renderError} />
      </>
    ),
  };

  return (
    <section className={styles.page}>
      <PageTitle title={t('sessions.title')} />
      <ReviewBreadcrumb current={t(TAB_LABEL_KEYS[tab])} />
      <AdminTabs />
      <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>{t('sessions.title')}</h1>
      <p className={cn(styles.description, 'mindra-text-sm-regular')}>
        {t(TAB_DESCRIPTION_KEYS[tab])}
      </p>
      <Tabs
        className={styles.page}
        defaultValue="sessions"
        onValueChange={handleTabChange}
        value={tab}
      >
        <Select
          aria-label={t('sessions.tabs')}
          className={styles.tabSelect}
          onChange={(event) => handleTabChange(event.target.value)}
          value={tab}
        >
          {SESSIONS_TABS.map((value) => (
            <SelectOption key={value} value={value}>
              {t(TAB_LABEL_KEYS[value])}
            </SelectOption>
          ))}
        </Select>
        <TabsList aria-label={t('sessions.tabs')} className={styles.tabList} variant="line">
          {SESSIONS_TABS.map((value) => (
            <TabsTrigger key={value} value={value}>
              {t(TAB_LABEL_KEYS[value])}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent className={styles.page} value={tab}>
          {panels[tab]}
        </TabsContent>
      </Tabs>
    </section>
  );
};

/**
 * "Phiên đăng nhập" (FIN-01 UC 4.12, luồng xem phiên; Figma 736:309190, 736:309861): the
 * sessions and the login attempts in two tabs, a select on a phone (Figma 736:309758). Open to
 * a user with View on FIN-01; ending a session follows what the backend allows per row.
 */
export const SessionsPage = () => (
  <PermissionGate action={EPermissionAction.View} module={EAuditModule.Fin01}>
    <SessionsContent />
  </PermissionGate>
);
