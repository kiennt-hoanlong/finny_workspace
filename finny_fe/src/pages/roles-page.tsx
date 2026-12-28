import { useState } from 'react';

import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { ErrorState, ListSkeleton, PageTitle } from '@/components/common';
import { AdminTabs, PermissionGate } from '@/features/access';
import { LeaveFormQuestion } from '@/features/approval';
import { useSessionQuery } from '@/features/auth';
import {
  hasErrorText,
  isAccessRefused,
  LeaveMatrixDialog,
  RoleActions,
  RoleList,
  RoleMatrixGrid,
  SaveMatrixDialog,
  useRoleMatrixEditor,
  useRoleMatrixPageQuery,
} from '@/features/role';
import { getErrorTextKey, useRoleNames } from '@/lib';
import { Badge, Button, Callout, cn } from '@mindra-ui';

import styles from './roles-page.module.css';

import type { ECompanyRole, IRoleMatrixPage, IRoleSummary } from '@finny/shared';

/** Placeholder rows while the roles load: one per role. */
const LOADING_ROWS = 9;

interface IRoleMatrixScreenProps {
  page: IRoleMatrixPage;
  summary: IRoleSummary;
  onSelect: (role: ECompanyRole) => void;
  /** Reads the roles again; `null` unless the last reading failed. */
  onRetry: (() => void) | null;
}

/** The screen while one role is shown; another role is another screen, its changes dropped. */
const RoleMatrixScreen = ({ page, summary, onSelect, onRetry }: IRoleMatrixScreenProps) => {
  const { t } = useTranslation('role');
  const { nameOf } = useRoleNames();
  const roleName = nameOf(summary.role, summary.name);
  const company = useSessionQuery().data?.activeCompany;
  const editor = useRoleMatrixEditor(summary.role);
  /** The name the role was just saved under, until its matrix is saved. */
  const [renamedTo, setRenamedTo] = useState<string | null>(null);
  const [askedRole, setAskedRole] = useState<ECompanyRole | null>(null);
  const isLeaving = editor.blocker.state === 'blocked' || askedRole !== null;
  // Cells not saved are counted in the question; without any, it is the form of the role that asks.
  const isLeavingCells = isLeaving && editor.isDirty;
  const isLeavingForm = isLeaving && !editor.isDirty;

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

  const askToSave = (): void => {
    setRenamedTo(null);
    editor.askToSave();
  };

  /** Whichever of the two failed is read again. */
  const retry = (): void => {
    onRetry?.();
    if (editor.matrixQuery.error) void editor.matrixQuery.refetch();
  };

  const renderActions = () =>
    page.canEdit ? (
      <div className={styles.actions}>
        {editor.isDirty ? (
          <Button onClick={editor.reset} variant="outline">
            {t('matrix.cancel')}
          </Button>
        ) : null}
        <Button disabled={!editor.isDirty || editor.isPreviewing} onClick={askToSave}>
          {t('matrix.save')}
        </Button>
      </div>
    ) : null;

  const renderNotices = () => (
    <>
      {renamedTo === null ? null : (
        <Callout title={t('edit.done', { role: nameOf(summary.role, renamedTo) })} tone="success" />
      )}
      {editor.saved ? (
        <Callout
          tone="success"
          title={t('matrix.saved', {
            role: roleName,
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
      {onRetry || editor.matrixQuery.error ? <ErrorState onRetry={retry} /> : null}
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
            actions={
              <RoleActions
                canEdit={page.canEdit}
                summary={summary}
                onSaved={(name) => {
                  editor.dismissSaved();
                  setRenamedTo(name);
                }}
              />
            }
          />
        ) : null}
      </div>
      <SaveMatrixDialog
        {...editor.save.dialog}
        preview={editor.preview}
        roleName={roleName}
        shouldShowError={editor.save.shouldShowError}
      />
      <LeaveMatrixDialog
        count={editor.changes.size}
        isOpen={isLeavingCells}
        onLeave={leave}
        onStay={stay}
        roleName={roleName}
      />
      <LeaveFormQuestion isOpen={isLeavingForm} onLeave={leave} onStay={stay} />
    </section>
  );
};

const RolesContent = () => {
  const { data: page, error, refetch } = useRoleMatrixPageQuery();
  const [selected, setSelected] = useState<ECompanyRole | null>(null);

  const retry = (): void => {
    void refetch();
  };
  // A page already read stays when reading it again fails: it may hold cells not saved.
  if (error && (!page || isAccessRefused(error))) return <ErrorState onRetry={retry} />;
  if (!page) return <ListSkeleton rows={LOADING_ROWS} />;
  const summary = page.roles.find(({ role }) => role === selected) ?? page.roles[0];
  if (!summary) return null;

  return (
    <RoleMatrixScreen
      key={summary.role}
      onRetry={error ? retry : null}
      onSelect={setSelected}
      page={page}
      summary={summary}
    />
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
