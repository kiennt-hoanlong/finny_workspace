import { useState } from 'react';

import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { ErrorState, ListSkeleton, PageTitle } from '@/components/common';
import { AdminTabs, PermissionGate } from '@/features/access';
import { useSessionQuery } from '@/features/auth';
import {
  hasErrorText,
  LeaveMatrixDialog,
  RoleList,
  RoleMatrixGrid,
  SaveMatrixDialog,
  useRoleMatrixEditor,
  useRoleMatrixPageQuery,
} from '@/features/role';
import { getErrorTextKey } from '@/lib';
import { Badge, Button, Callout, cn } from '@mindra-ui';

import styles from './roles-page.module.css';

import type { ECompanyRole, IRoleMatrixPage, IRoleSummary } from '@finny/shared';

/** Placeholder rows while the roles load: one per role. */
const LOADING_ROWS = 9;

interface IRoleMatrixScreenProps {
  page: IRoleMatrixPage;
  summary: IRoleSummary;
  onSelect: (role: ECompanyRole) => void;
}

/** The screen while one role is shown; another role is another screen, its changes dropped. */
const RoleMatrixScreen = ({ page, summary, onSelect }: IRoleMatrixScreenProps) => {
  const { t } = useTranslation('role');
  const company = useSessionQuery().data?.activeCompany;
  const editor = useRoleMatrixEditor(summary.role);
  const [askedRole, setAskedRole] = useState<ECompanyRole | null>(null);
  const isLeaving = editor.blocker.state === 'blocked' || askedRole !== null;

  const select = (role: ECompanyRole): void => {
    if (role === summary.role) return;
    if (editor.isDirty) setAskedRole(role);
    else onSelect(role);
  };
  const stay = (): void => {
    setAskedRole(null);
    if (editor.blocker.state === 'blocked') editor.blocker.reset();
  };
  const leave = (): void => {
    if (askedRole !== null) onSelect(askedRole);
    if (editor.blocker.state === 'blocked') editor.blocker.proceed();
  };

  const renderActions = () =>
    page.canEdit ? (
      <div className={styles.actions}>
        {editor.isDirty ? (
          <Button onClick={editor.reset} variant="outline">
            {t('matrix.cancel')}
          </Button>
        ) : null}
        <Button disabled={!editor.isDirty || editor.isPreviewing} onClick={editor.askToSave}>
          {t('matrix.save')}
        </Button>
      </div>
    ) : null;

  const renderNotices = () => (
    <>
      {editor.saved ? (
        <Callout
          tone="success"
          title={t('matrix.saved', {
            role: summary.name,
            on: editor.saved.switchedOnCount,
            off: editor.saved.switchedOffCount,
          })}
        />
      ) : null}
      {editor.previewError && hasErrorText(editor.previewError) ? (
        <Callout
          title={t(getErrorTextKey(editor.previewError), { ns: 'common' })}
          tone="destructive"
        />
      ) : null}
      {editor.matrixQuery.error ? (
        <ErrorState
          onRetry={() => {
            void editor.matrixQuery.refetch();
          }}
        />
      ) : null}
    </>
  );

  return (
    <section className={styles.page}>
      <PageTitle title={t('matrix.title')} />
      <AdminTabs />
      <header className={styles.header}>
        <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>{t('matrix.title')}</h1>
        {editor.isDirty ? (
          <Badge variant="warning">{t('matrix.unsaved', { count: editor.changes.size })}</Badge>
        ) : null}
        {renderActions()}
      </header>
      <p className={cn(styles.intro, 'mindra-text-sm-regular')}>
        {t('matrix.intro', { company: company?.name ?? '' })}
      </p>
      {renderNotices()}
      <div className={styles.columns}>
        <RoleList
          companyId={company?.id}
          onSelect={select}
          roles={page.roles}
          selected={summary.role}
        />
        {editor.matrixQuery.data ? (
          <RoleMatrixGrid
            canEdit={page.canEdit}
            cells={editor.cells}
            changes={editor.changes}
            onToggle={editor.toggle}
            summary={summary}
          />
        ) : null}
      </div>
      <SaveMatrixDialog
        {...editor.save.dialog}
        preview={editor.preview}
        roleName={summary.name}
        shouldShowError={editor.save.shouldShowError}
      />
      <LeaveMatrixDialog
        count={editor.changes.size}
        isOpen={isLeaving}
        onLeave={leave}
        onStay={stay}
        roleName={summary.name}
      />
    </section>
  );
};

const RolesContent = () => {
  const { data: page, error, refetch } = useRoleMatrixPageQuery();
  const [selected, setSelected] = useState<ECompanyRole | null>(null);
  if (error) {
    return (
      <ErrorState
        onRetry={() => {
          void refetch();
        }}
      />
    );
  }
  if (!page) return <ListSkeleton rows={LOADING_ROWS} />;
  const summary = page.roles.find(({ role }) => role === selected) ?? page.roles[0];
  if (!summary) return null;

  return (
    <RoleMatrixScreen key={summary.role} onSelect={setSelected} page={page} summary={summary} />
  );
};

/**
 * "Vai trò và quyền" (FIN-01 UC 4.11; Figma 736:299744): the nine roles and the permission
 * matrix of the one chosen. Open with View on FIN-01; only an administrator at the root company
 * edits (QT-32), as the backend says with `canEdit`.
 */
export const RolesPage = () => (
  <PermissionGate action={EPermissionAction.View} module={EAuditModule.Fin01}>
    <RolesContent />
  </PermissionGate>
);
