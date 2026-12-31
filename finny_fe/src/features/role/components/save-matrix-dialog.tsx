import { IMMEDIATE_NOTICE_MODULES } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { PasswordActionDialog } from '@/features/auth';
import { Callout } from '@mindra-ui';

import { composeMatrixRefusalText, joinNames } from '../format';
import styles from './role-matrix.module.css';

import type { IRoleCellChange, IRoleMatrixPreview } from '@finny/shared';

import type { IConfirmPasswordDialogProps } from '@/features/auth';

interface ISaveMatrixDialogProps extends IConfirmPasswordDialogProps {
  roleName: string;
  preview: IRoleMatrixPreview | null;
}

const CELL_SEPARATOR = '; ';

/**
 * Step 5 of FIN-01 UC 4.11 (Figma 739:107551): the cells that will switch on and off, the users
 * affected, the notice sent at once for an accounting row (QT-40 d), then the password.
 */
export const SaveMatrixDialog = ({ roleName, preview, ...dialog }: ISaveMatrixDialogProps) => {
  const { t } = useTranslation(['role', 'common']);
  const { t: tCommon } = useTranslation('common');
  const refusal = composeMatrixRefusalText(dialog.error, t, tCommon);
  const formatCells = (cells: IRoleCellChange[]): string =>
    cells
      .map(({ module, action }) =>
        t('matrix.preview.cell', { module: t(`module.${module}`), action: t(`action.${action}`) }),
      )
      .join(CELL_SEPARATOR);
  const noticed = [
    ...new Set(
      (preview?.switchedOn ?? [])
        .filter(({ module }) => IMMEDIATE_NOTICE_MODULES.includes(module))
        .map(({ module }) => t(`module.${module}`)),
    ),
  ];

  return (
    <PasswordActionDialog
      {...dialog}
      description={t('matrix.preview.description')}
      title={t('matrix.preview.title', { role: roleName })}
      refusal={
        refusal ? <Callout className={styles.wrap} title={refusal} tone="destructive" /> : null
      }
    >
      {preview ? (
        <dl className={styles.summary}>
          <div className={styles.summaryRow}>
            <dt>{t('matrix.preview.on', { count: preview.switchedOn.length })}</dt>
            <dd>{formatCells(preview.switchedOn)}</dd>
          </div>
          <div className={styles.summaryRow}>
            <dt>{t('matrix.preview.off', { count: preview.switchedOff.length })}</dt>
            <dd>{formatCells(preview.switchedOff)}</dd>
          </div>
          <div className={styles.summaryRow}>
            <dt>{t('matrix.preview.affected')}</dt>
            <dd>{t('matrix.preview.affectedValue', { count: preview.affectedUserCount })}</dd>
          </div>
        </dl>
      ) : null}
      {noticed.length > 0 ? (
        <Callout
          className={styles.wrap}
          title={t('matrix.preview.notice', { modules: joinNames(noticed) })}
          tone="info"
        >
          {t('matrix.preview.noticeDetail')}
        </Callout>
      ) : null}
    </PasswordActionDialog>
  );
};
