import { useState } from 'react';

import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { ErrorState, ListSkeleton, PageTitle } from '@/components/common';
import {
  AdminTabs,
  PermissionGate,
  useIsActiveDirector,
  usePermission,
  useWritePermission,
} from '@/features/access';
import { useSessionQuery } from '@/features/auth';
import { CreateUserDialog, UserBreadcrumb, UserList, UserListToolbar } from '@/features/user';
import { Badge, Button, cn } from '@mindra-ui';

import styles from './user-page.module.css';

/** Placeholder rows while the first page of users loads. */
const LOADING_ROWS = 5;

const UsersContent = () => {
  const { t } = useTranslation('user');
  const company = useSessionQuery().data?.activeCompany;
  // Without the cell the list is of the administrators of every company, not of this one.
  const isOfCompany = usePermission(EAuditModule.Fin01, EPermissionAction.View);
  const canCreate = useWritePermission(EAuditModule.Fin01, EPermissionAction.Create);
  const [isCreating, setIsCreating] = useState(false);
  const openCreate = (): void => setIsCreating(true);

  return (
    <section className={styles.page}>
      <PageTitle title={t('list.title')} />
      <UserBreadcrumb isList />
      <AdminTabs />
      <header className={styles.header}>
        <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>{t('list.title')}</h1>
        {company && isOfCompany ? (
          <Badge variant="secondary">{t('list.atCompany', { company: company.name })}</Badge>
        ) : null}
        {canCreate ? (
          <Button className={styles.create} onClick={openCreate}>
            {t('list.create')}
          </Button>
        ) : null}
      </header>
      <UserListToolbar />
      <UserList
        loading={<ListSkeleton rows={LOADING_ROWS} />}
        onCreate={canCreate ? openCreate : undefined}
        renderError={({ onRetry, requestId, error }) => (
          <ErrorState error={error} onRetry={onRetry} requestId={requestId} />
        )}
      />
      <CreateUserDialog isOpen={isCreating} onClose={() => setIsCreating(false)} />
    </section>
  );
};

/**
 * FIN-01 UC 4.4, main flow "Xem danh sách" (Figma 736:264241). Open to a user with View on
 * FIN-01 at the working company; "Thêm người dùng", a dialog over the list, also needs Create.
 * Without the cell it is open to an active director, whom the server then answers with the
 * administrators alone, to lock one in an emergency (QT-10a f).
 */
export const UsersPage = () => {
  const isActiveDirector = useIsActiveDirector();

  return (
    <PermissionGate
      action={EPermissionAction.View}
      isOpenWithoutCell={isActiveDirector}
      module={EAuditModule.Fin01}
    >
      <UsersContent />
    </PermissionGate>
  );
};
