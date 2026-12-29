import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { Card, cn } from '@mindra-ui';

import { getTrackingLabels } from '../account-view';
import { useAccountParentQuery } from '../hooks';
import { AccountHistory } from './account-history';
import { AccountParentFailure } from './account-parent-failure';
import { AccountRowActions } from './account-row-actions';
import styles from './account.module.css';

import type { IAccountView } from '@finny/shared';

interface IAccountDetailPanelProps {
  account: IAccountView;
  /** Kept on screen while a form on it is open; `null` once it closes. */
  onHold: (account: IAccountView | null) => void;
  isPageThere: () => boolean;
  onNotice: (text: string, tone: 'success' | 'destructive') => void;
  onSelect: (id: string | null) => void;
  onMoved: (account: IAccountView) => void;
}

/**
 * The detail of the selected account, on the right of the tree (UC 4.1 bước 5; BA 16/12/2026):
 * Bảng 4.2, the buttons of UC 4.2 and the change history. "Xem sổ" waits for FIN-13, the MISA
 * rules for UC 4.6.
 */
export const AccountDetailPanel = ({
  account,
  onHold,
  isPageThere,
  onNotice,
  onSelect,
  onMoved,
}: IAccountDetailPanelProps) => {
  const { t } = useTranslation('account');
  const parentRead = useAccountParentQuery(account.parentId);
  const parent = parentRead.data;
  // The API gives the own accounts of the working company only.
  const companyName = useSessionQuery().data?.activeCompany?.name ?? '';
  const title = `${account.code} · ${account.name}`;
  const yesNo = (value: boolean): string => (value ? t('detail.yes') : t('detail.no'));
  const rows: [string, string][] = [
    [t('field.code'), account.code],
    [t('field.name'), account.name],
    [t('field.nameEn'), account.nameEn ?? ''],
    [t('field.scope'), account.isOwn ? t('scope.COMPANY') : t('scope.SHARED')],
    ...(account.isOwn ? [[t('field.company'), companyName] satisfies [string, string]] : []),
    [t('field.parent'), parent ? `${parent.code} · ${parent.name}` : ''],
    [t('field.level'), String(account.level)],
    [t('field.type'), t(`type.${account.type}`)],
    [t('field.balanceNature'), account.balanceNature ? t(`balance.${account.balanceNature}`) : ''],
    [t('field.isPostable'), yesNo(account.isPostable)],
    [t('field.tracking'), getTrackingLabels(account, t).join(', ')],
    [t('field.isForeignMonetaryItem'), yesNo(account.isForeignMonetaryItem)],
    [t('field.postingLocked'), yesNo(account.postingLocked)],
    [t('field.manualControlLevel'), t(`control.${account.manualControlLevel}`)],
    [t('field.status'), t(`status.${account.status}`)],
  ];

  return (
    <Card aria-label={t('detail.title')} className={styles.detail} role="region">
      <h2 className="mindra-text-lg-semibold">{title}</h2>
      <AccountParentFailure key={account.parentId} read={parentRead} />
      <AccountRowActions
        account={account}
        isPageThere={isPageThere}
        onHold={onHold}
        onMoved={onMoved}
        onNotice={onNotice}
        onSelect={onSelect}
        parent={parent}
      />
      <dl className={cn(styles.detailList, 'mindra-text-sm-regular')}>
        {rows.map(([label, value]) => (
          <div key={label} className={styles.detailRow}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <h3 className="mindra-text-base-semibold">{t('detail.history')}</h3>
      <AccountHistory key={`${account.id}-${account.updatedAt}`} id={account.id} />
    </Card>
  );
};
