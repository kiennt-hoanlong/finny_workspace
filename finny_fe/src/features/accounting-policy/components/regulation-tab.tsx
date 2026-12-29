import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useWritePermission } from '@/features/access';
import { ConfirmQuestionDialog } from '@/features/approval';
import { useKeptRead, useOpenDialog } from '@/lib';
import { Button, Card, cn, useToast } from '@mindra-ui';

import { SELECTED_REGULATION_PARAM } from '../config';
import {
  useAccountingPolicyParams,
  useDeleteRegulationMutation,
  useRegulationListQuery,
} from '../hooks';
import { findNeighbourId, findRegulationDeleteRefusal } from '../regulation-view';
import { usePolicyErrorText } from '../use-policy-error-text';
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
  | { kind: 'delete'; regulation: IAccountingRegulation; neighbourId: string | null };

interface IDeleteRegulationQuestionProps {
  regulation: IAccountingRegulation;
  onClose: () => void;
  onDeleted: () => void;
}

/** "Xóa" (Quy chế bước 3), asked first. Its request is its own: another question is not told. */
const DeleteRegulationQuestion = ({
  regulation,
  onClose,
  onDeleted,
}: IDeleteRegulationQuestionProps) => {
  const { t } = useTranslation('accountingPolicy');
  const errorText = usePolicyErrorText();
  const remove = useDeleteRegulationMutation(onDeleted);

  return (
    <ConfirmQuestionDialog
      isDestructive
      isOpen
      confirmLabel={t('action.delete')}
      errorText={remove.error ? errorText(remove.error) : null}
      isPending={remove.isPending}
      onCancel={onClose}
      question={t('regulation.delete.question', { documentNo: regulation.documentNo })}
      onConfirm={() =>
        remove.mutate({ id: regulation.id, expectedUpdatedAt: regulation.updatedAt })
      }
    />
  );
};

/** Quy chế bước 1 to 3: the list, its filters, and the add, edit, detail and delete dialogs. */
export const RegulationTab = ({ company, loading, renderError }: IRegulationTabProps) => {
  const { t } = useTranslation('accountingPolicy');
  const { showToast } = useToast();
  const { data: rows, failure } = useKeptRead(useRegulationListQuery());
  const [params, setParams] = useAccountingPolicyParams();
  const opened = useOpenDialog<TOpenDialog>();
  const { dialog: open, close } = opened;
  const canCreate = useWritePermission(EAuditModule.Fin02, EPermissionAction.Create);
  const canUpdate = useWritePermission(EAuditModule.Fin02, EPermissionAction.Update);
  const canDelete = useWritePermission(EAuditModule.Fin02, EPermissionAction.Delete);
  const select = (id: string | null): void => {
    void setParams({ [SELECTED_REGULATION_PARAM]: id });
  };

  if (failure) return renderError(failure);
  if (!rows) return loading;
  const isFiltered = params.topic !== 'all' || params.missingFile;
  const emptyText = isFiltered ? t('regulation.emptyFiltered') : t('regulation.empty', { company });
  const handleSaved = (saved: IAccountingRegulation): void => {
    showToast(t('regulation.toast.saved', { documentNo: saved.documentNo }));
    if (opened.finish()) select(saved.id);
  };
  const askEdit = (regulation: IAccountingRegulation): void =>
    opened.open({ kind: 'form', regulation });
  // 3b, issue #27: a referenced regulation is refused before the question (diagram 16).
  const askDelete = (regulation: IAccountingRegulation): void => {
    const refusal = findRegulationDeleteRefusal(regulation, t);
    if (refusal) {
      showToast(refusal, 'destructive');
      return;
    }
    opened.open({ kind: 'delete', regulation, neighbourId: findNeighbourId(rows, regulation.id) });
  };

  return (
    <div className={styles.section}>
      <div className={styles.filters}>
        <RegulationFilters />
        {canCreate ? (
          <Button
            className={styles.headerAction}
            onClick={() => opened.open({ kind: 'form', regulation: null })}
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
          onOpen={(id) => opened.open({ kind: 'detail', id })}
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
      {open?.kind === 'delete' ? (
        <DeleteRegulationQuestion
          onClose={close}
          regulation={open.regulation}
          onDeleted={() => {
            const { documentNo } = open.regulation;
            showToast(t('regulation.toast.deleted', { documentNo }));
            if (opened.finish()) select(open.neighbourId);
          }}
        />
      ) : null}
    </div>
  );
};
