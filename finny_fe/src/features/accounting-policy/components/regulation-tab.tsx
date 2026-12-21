import { useState } from 'react';

import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useWritePermission } from '@/features/access';
import { ConfirmQuestionDialog } from '@/features/approval';
import { isApiError } from '@/lib';
import { Button, Card, cn, useToast } from '@mindra-ui';

import { SELECTED_REGULATION_PARAM } from '../config';
import {
  useAccountingPolicyParams,
  useDeleteRegulationMutation,
  useRegulationListQuery,
} from '../hooks';
import { findPolicyErrorText } from '../policy-error-text';
import { findNeighbourId, findRegulationDeleteRefusal } from '../regulation-view';
import styles from './accounting-policy.module.css';
import { RegulationDetailDialog } from './regulation-detail-dialog';
import { RegulationFilters } from './regulation-filters';
import { RegulationFormDialog } from './regulation-form-dialog';
import { RegulationTable } from './regulation-table';

import type { IAccountingRegulation } from '@finny/shared';

import type { IAccountingPolicyScreenProps } from './accounting-policy-screen';

interface IRegulationTabProps extends IAccountingPolicyScreenProps {
  company: string;
}

/** The dialog open on the tab: the form (`null` id adds), the detail, or the delete question. */
type TOpenDialog =
  | { kind: 'form'; regulation: IAccountingRegulation | null }
  | { kind: 'detail'; id: string }
  | { kind: 'delete'; regulation: IAccountingRegulation; neighbourId: string | null }
  | null;

/** Quy chế bước 1 to 3: the list, its filters, and the add, edit, detail and delete dialogs. */
export const RegulationTab = ({ company, loading, renderError }: IRegulationTabProps) => {
  const { t } = useTranslation('accountingPolicy');
  const { t: tCommon } = useTranslation('common');
  const { showToast } = useToast();
  const query = useRegulationListQuery();
  const [params, setParams] = useAccountingPolicyParams();
  const [open, setOpen] = useState<TOpenDialog>(null);
  const canCreate = useWritePermission(EAuditModule.Fin02, EPermissionAction.Create);
  const canUpdate = useWritePermission(EAuditModule.Fin02, EPermissionAction.Update);
  const canDelete = useWritePermission(EAuditModule.Fin02, EPermissionAction.Delete);
  const close = (): void => setOpen(null);
  const select = (id: string | null): void => {
    void setParams({ [SELECTED_REGULATION_PARAM]: id });
  };
  const removal = useDeleteRegulationMutation(() => {
    if (open?.kind === 'delete') {
      showToast(t('regulation.toast.deleted', { documentNo: open.regulation.documentNo }));
      select(open.neighbourId);
    }
    close();
  });

  if (query.isPending) return loading;
  if (query.isError) {
    const requestId = isApiError(query.error) ? query.error.requestId : undefined;
    return renderError({
      onRetry: () => {
        void query.refetch();
      },
      requestId,
    });
  }
  const rows = query.data;
  const isFiltered = params.topic !== 'all' || params.missingFile;
  const emptyText = isFiltered ? t('regulation.emptyFiltered') : t('regulation.empty', { company });
  const handleSaved = (saved: IAccountingRegulation): void => {
    showToast(t('regulation.toast.saved', { documentNo: saved.documentNo }));
    select(saved.id);
    close();
  };
  const askEdit = (regulation: IAccountingRegulation): void =>
    setOpen({ kind: 'form', regulation });
  // 3b, issue #27: a referenced regulation is refused before the question (diagram 16).
  const askDelete = (regulation: IAccountingRegulation): void => {
    const refusal = findRegulationDeleteRefusal(regulation, t);
    if (refusal) {
      showToast(refusal, 'destructive');
      return;
    }
    setOpen({ kind: 'delete', regulation, neighbourId: findNeighbourId(rows, regulation.id) });
  };

  return (
    <div className={styles.section}>
      <div className={styles.filters}>
        <RegulationFilters />
        {canCreate ? (
          <Button
            className={styles.headerAction}
            onClick={() => setOpen({ kind: 'form', regulation: null })}
          >
            {t('action.add')}
          </Button>
        ) : null}
      </div>
      <Card>
        <div className={styles.cardHead}>
          <h2 className={cn(styles.title, 'mindra-text-md-semibold')}>
            {t('regulation.listTitle')}
          </h2>
          <span className={cn(styles.muted, 'mindra-text-xs-regular')}>
            {t('regulation.count', { company, count: rows.length })}
          </span>
        </div>
        <RegulationTable
          emptyText={emptyText}
          onDelete={canDelete ? askDelete : null}
          onEdit={canUpdate ? askEdit : null}
          onOpen={(id) => setOpen({ kind: 'detail', id })}
          rows={rows}
          selectedId={params[SELECTED_REGULATION_PARAM]}
        />
      </Card>
      {open?.kind === 'form' ? (
        <RegulationFormDialog
          company={company}
          onCancel={close}
          onSaved={handleSaved}
          regulation={open.regulation}
        />
      ) : null}
      {open?.kind === 'detail' ? (
        <RegulationDetailDialog
          id={open.id}
          onClose={close}
          onDelete={canDelete ? askDelete : null}
          onEdit={canUpdate ? askEdit : null}
        />
      ) : null}
      <ConfirmQuestionDialog
        isDestructive
        confirmLabel={t('action.delete')}
        errorText={removal.error ? findPolicyErrorText(removal.error, t, tCommon) : null}
        isOpen={open?.kind === 'delete'}
        isPending={removal.isPending}
        onCancel={close}
        onConfirm={() => {
          if (open?.kind === 'delete') removal.mutate(open.regulation.id);
        }}
        question={
          open?.kind === 'delete'
            ? t('regulation.delete.question', { documentNo: open.regulation.documentNo })
            : ''
        }
      />
    </div>
  );
};
