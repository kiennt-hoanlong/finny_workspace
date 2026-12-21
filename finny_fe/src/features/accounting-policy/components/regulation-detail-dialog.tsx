import { isAccountingPolicyKey } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import {
  Badge,
  Button,
  cn,
  Dialog,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  formatIsoAsVnDate,
  Skeleton,
} from '@mindra-ui';

import { composeRegulationFileUrl } from '../api';
import { useRegulationDetailQuery } from '../hooks';
import styles from './accounting-policy.module.css';

import type { IAccountingRegulation } from '@finny/shared';

/**
 * Quy chế bước 1: the fields of Bảng 4.7a, the signed file and the ones it replaced, and the
 * choices and accounts that point at the regulation. Read only (issue #28 phần 3).
 */
interface IRegulationDetailDialogProps {
  id: string;
  onClose: () => void;
  /** `null`: the viewer lacks the cell and the button is not shown (QT-63). */
  onEdit: ((regulation: IAccountingRegulation) => void) | null;
  onDelete: ((regulation: IAccountingRegulation) => void) | null;
}

export const RegulationDetailDialog = ({
  id,
  onClose,
  onEdit,
  onDelete,
}: IRegulationDetailDialogProps) => {
  const { t } = useTranslation('accountingPolicy');
  const query = useRegulationDetailQuery(id);
  const detail = query.data;
  const nameOf = (key: string): string =>
    isAccountingPolicyKey(key) ? t(`policy.name.${key}`) : key;

  return (
    <Dialog open className={styles.dialog} onOpenChange={onClose}>
      <DialogHeader>
        <DialogTitle>{detail?.documentNo ?? ''}</DialogTitle>
      </DialogHeader>
      {detail ? (
        <div className={styles.fields}>
          <p className="mindra-text-sm-regular">
            {t('regulation.field.issuedOn')}: {formatIsoAsVnDate(detail.issuedOn)}
          </p>
          <p className="mindra-text-sm-regular">
            {t('regulation.field.appliesFrom')}: {formatIsoAsVnDate(detail.appliesFrom)}
          </p>
          <p className="mindra-text-sm-regular">
            {t('regulation.field.topic')}: {t(`topic.${detail.topic}`)}
          </p>
          <p className={cn(styles.wide, 'mindra-text-sm-regular')}>{detail.content}</p>
          <div className={styles.wide}>
            <span className="mindra-text-sm-semibold">{t('regulation.field.signedFile')}: </span>
            {detail.signedFile ? (
              <a download href={composeRegulationFileUrl(id, detail.signedFile.id)}>
                {detail.signedFile.fileName}
              </a>
            ) : (
              <Badge variant="warning">{t('regulation.missingFile')}</Badge>
            )}
          </div>
          {detail.replacedFiles.length > 0 ? (
            <ul className={cn(styles.list, styles.wide)}>
              {detail.replacedFiles.map((file) => (
                <li key={file.id}>
                  <a download href={composeRegulationFileUrl(id, file.id)}>
                    {file.fileName}
                  </a>{' '}
                  <Badge variant="secondary">{t('regulation.replaced')}</Badge>
                </li>
              ))}
            </ul>
          ) : null}
          <div className={styles.wide}>
            <p className="mindra-text-sm-semibold">{t('regulation.detail.choices')}</p>
            <ul className={styles.list}>
              {detail.policyChoices.map((choice) => (
                <li key={`${choice.year}-${choice.policyKey}`}>
                  {t('regulation.detail.choiceOfYear', {
                    name: nameOf(choice.policyKey),
                    year: choice.year,
                  })}
                </li>
              ))}
            </ul>
            {detail.policyChoices.length === 0 ? (
              <p className={cn(styles.muted, 'mindra-text-xs-regular')}>
                {t('regulation.detail.none')}
              </p>
            ) : null}
          </div>
          <div className={styles.wide}>
            <p className="mindra-text-sm-semibold">{t('regulation.detail.accounts')}</p>
            <p className="mindra-text-sm-regular">
              {detail.accounts.map((account) => account.code).join(', ') ||
                t('regulation.detail.none')}
            </p>
          </div>
        </div>
      ) : (
        <Skeleton />
      )}
      <DialogFooter>
        {detail && onDelete ? (
          <Button onClick={() => onDelete(detail)} variant="outline">
            {t('action.delete')}
          </Button>
        ) : null}
        {detail && onEdit ? (
          <Button onClick={() => onEdit(detail)} variant="outline">
            {t('action.edit')}
          </Button>
        ) : null}
        <Button onClick={onClose} variant="outline">
          {t('action.close')}
        </Button>
      </DialogFooter>
    </Dialog>
  );
};
