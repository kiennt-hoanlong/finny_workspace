import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useWritePermission } from '@/features/access';
import { ConfirmQuestionDialog } from '@/features/approval';
import { useOpenDialog } from '@/lib';
import {
  Button,
  Card,
  cn,
  DataGrid,
  GridBody,
  GridCell,
  GridHead,
  GridHeaderCell,
  GridRow,
  useToast,
} from '@mindra-ui';

import { useDeleteAttachmentRuleMutation } from '../hooks';
import { useVoucherTypeErrorText } from '../use-voucher-type-error-text';
import { AttachmentRuleDialog } from './attachment-rule-dialog';
import styles from './voucher-type.module.css';

import type { IVoucherAttachmentRule, IVoucherTypeDetail } from '@finny/shared';

type TRuleDialog =
  { kind: 'add' } | { kind: 'edit' | 'delete'; rule: IVoucherAttachmentRule } | null;

const { Fin02 } = EAuditModule;

interface IDeleteRuleQuestionProps {
  type: IVoucherTypeDetail;
  rule: IVoucherAttachmentRule;
  company: string;
  onClose: () => void;
  onDone: () => void;
}

/** Luồng xóa bước 3: asked first, "Xóa" in red (QT-93 d); the company goes back to the shared rule. */
const DeleteRuleQuestion = ({ type, rule, company, onClose, onDone }: IDeleteRuleQuestionProps) => {
  const { t } = useTranslation('voucherType');
  const errorText = useVoucherTypeErrorText();
  const remove = useDeleteAttachmentRuleMutation(onDone);

  return (
    <ConfirmQuestionDialog
      isDestructive
      isOpen
      confirmLabel={t('action.delete')}
      consequence={t('rule.deleteConsequence', { company })}
      errorText={remove.error ? errorText(remove.error) : null}
      isPending={remove.isPending}
      onCancel={onClose}
      question={t('rule.deleteQuestion', { company, type: type.name })}
      onConfirm={() =>
        remove.mutate({ typeId: type.id, ruleId: rule.id, expectedUpdatedAt: rule.updatedAt })
      }
    />
  );
};

/**
 * "Quy định" of the detail (4.10 bước 4 to 6, luồng xóa bước 3; Figma 673:155700): the shared rule
 * first, then the companies' own; "Sửa" with Update, "Xóa" of an own rule with Delete,
 * "Thêm quy định riêng" with Create. Each write says so in the corner and stays on the detail.
 */
export const AttachmentRulesCard = ({ type }: { type: IVoucherTypeDetail }) => {
  const { t } = useTranslation('voucherType');
  const { showToast } = useToast();
  const { dialog, open, close, finish: finishDialog } = useOpenDialog<NonNullable<TRuleDialog>>();
  const canCreate = useWritePermission(Fin02, EPermissionAction.Create);
  const canUpdate = useWritePermission(Fin02, EPermissionAction.Update);
  const canDelete = useWritePermission(Fin02, EPermissionAction.Delete);

  const finish = (key: string, company: string | undefined): void => {
    showToast(t(key, { company, type: type.name }));
    finishDialog();
  };
  const handleSaved = (saved: IVoucherAttachmentRule): void => {
    if (dialog?.kind === 'add') finish('notice.ownRuleAdded', saved.company?.name);
    else
      finish(saved.company ? 'notice.ownRuleSaved' : 'notice.sharedRuleSaved', saved.company?.name);
  };

  const renderActions = (rule: IVoucherAttachmentRule) => (
    <span className={styles.rowActions}>
      {canUpdate ? (
        <Button onClick={() => open({ kind: 'edit', rule })} size="sm" variant="ghost">
          {t('action.edit')}
        </Button>
      ) : null}
      {canDelete && rule.company ? (
        <Button onClick={() => open({ kind: 'delete', rule })} size="sm" variant="ghost">
          {t('action.delete')}
        </Button>
      ) : null}
    </span>
  );

  return (
    <Card className={styles.card}>
      <div className={styles.cardHeader}>
        <h2 className={cn(styles.cardTitle, 'mindra-text-base-semibold')}>{t('rule.cardTitle')}</h2>
        <p className={cn(styles.cardHint, 'mindra-text-sm-regular')}>{t('rule.cardHint')}</p>
      </div>
      <div className={styles.tableScroll}>
        <DataGrid>
          <GridHead>
            <GridRow>
              <GridHeaderCell>{t('rule.scope')}</GridHeaderCell>
              <GridHeaderCell>{t('rule.attachmentRequired')}</GridHeaderCell>
              <GridHeaderCell>{t('rule.note')}</GridHeaderCell>
              <GridHeaderCell>{t('column.actions')}</GridHeaderCell>
            </GridRow>
          </GridHead>
          <GridBody>
            {type.attachmentRules.map((rule) => (
              <GridRow key={rule.id}>
                <GridCell>{rule.company?.name ?? t('rule.allCompanies')}</GridCell>
                <GridCell>{rule.attachmentRequired ? t('yes') : t('no')}</GridCell>
                <GridCell>{rule.note}</GridCell>
                <GridCell>{renderActions(rule)}</GridCell>
              </GridRow>
            ))}
          </GridBody>
        </DataGrid>
      </div>
      {canCreate ? (
        <div className={styles.rulesFooter}>
          <Button onClick={() => open({ kind: 'add' })} variant="outline">
            {t('rule.add')}
          </Button>
        </div>
      ) : null}
      {dialog?.kind === 'add' || dialog?.kind === 'edit' ? (
        <AttachmentRuleDialog
          onClose={close}
          onDone={handleSaved}
          rule={dialog.kind === 'edit' ? dialog.rule : null}
          type={type}
        />
      ) : null}
      {dialog?.kind === 'delete' ? (
        <DeleteRuleQuestion
          company={dialog.rule.company?.name ?? ''}
          onClose={close}
          onDone={() => finish('notice.ownRuleDeleted', dialog.rule.company?.name)}
          rule={dialog.rule}
          type={type}
        />
      ) : null}
    </Card>
  );
};
