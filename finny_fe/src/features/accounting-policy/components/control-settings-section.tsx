import { useState } from 'react';

import { EAuditModule, EControlSettingKey, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useWritePermission } from '@/features/access';
import { findApprovalErrorText, useWithdrawApprovalMutation } from '@/features/approval';
import { useSessionQuery } from '@/features/auth';
import { isApiError } from '@/lib';
import { Callout, Card, cn, useToast } from '@mindra-ui';

import { formatSettingValue } from '../format';
import { useControlSettingsQuery, useRefreshAccountingPolicy } from '../hooks';
import { usePolicyErrorText } from '../use-policy-error-text';
import styles from './accounting-policy.module.css';
import { CeoOptionDialog } from './ceo-option-dialog';
import { ControlSettingTable } from './control-setting-table';
import { ParameterDialog } from './parameter-dialog';

import type { IControlSetting } from '@finny/shared';

import type { IAccountingPolicyScreenProps } from './accounting-policy-screen';
import type { IConfirmationRead } from './parameter-dialog';

interface IControlSettingsSectionProps extends IAccountingPolicyScreenProps {
  company: string;
}

type TEditing =
  | { group: 'parameter'; setting: IControlSetting; confirmation: IConfirmationRead }
  | { group: 'ceo'; setting: IControlSetting }
  | null;

/**
 * "Tham số kiểm soát" (Tham số bước 1 to 4) and "Lựa chọn của Tổng giám đốc" (bước 1 to 3) of
 * the working company. A parameter waiting for the CEO shows its new value and keeps "Sửa" off
 * (3b); its requester may withdraw it (4c). Only a CEO of the company edits the CEO options (2a).
 * An inactive company is view only (QT-83 c2, FIN-01 QT-16.2 a).
 */
export const ControlSettingsSection = ({
  company,
  loading,
  renderError,
}: IControlSettingsSectionProps) => {
  const { t } = useTranslation('accountingPolicy');
  const { t: tApproval } = useTranslation('approval');
  const errorText = usePolicyErrorText();
  const { showToast } = useToast();
  const query = useControlSettingsQuery();
  const refresh = useRefreshAccountingPolicy();
  const [editing, setEditing] = useState<TEditing>(null);
  const canChange = useWritePermission(EAuditModule.Fin02, EPermissionAction.ChangePolicy);
  const isCompanyActive = useSessionQuery().data?.activeCompany?.isActive === true;
  const withdraw = useWithdrawApprovalMutation(() => {
    void refresh();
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
  const settings = query.data;
  const waiting = settings.parameters.filter((setting) => setting.pending !== null);
  const close = (): void => setEditing(null);
  // Kept as it is now: read again behind the dialog, it changes neither its form nor what it sends.
  const editParameter = (setting: IControlSetting): void =>
    setEditing({
      group: 'parameter',
      setting,
      confirmation: {
        isOn: settings.requiresCeoConfirmation,
        updatedAt:
          settings.ceoOptions.find(
            ({ key }) => key === EControlSettingKey.CeoConfirmsThresholdChange,
          )?.updatedAt ?? null,
      },
    });
  const handleWithdraw = (setting: IControlSetting): void => {
    if (!setting.pending) return;
    withdraw.mutate(setting.pending.requestId, {
      onSuccess: () =>
        showToast(t('setting.toast.withdrawn', { name: t(`setting.short.${setting.key}`) })),
      // QT-83 c, c2: why it stays, and the row as it is now (the CEO may have decided it).
      onError: (error) => {
        showToast(findApprovalErrorText(error, tApproval) ?? errorText(error), 'destructive');
        void refresh();
      },
    });
  };

  return (
    <>
      <Card>
        <div className={styles.cardHead}>
          <h2 className={cn(styles.title, 'mindra-text-md-semibold')}>
            {t('setting.parametersTitle')}
          </h2>
          <span className={cn(styles.muted, 'mindra-text-xs-regular')}>
            {t('setting.parametersNote', { count: settings.parameters.length })}
          </span>
        </div>
        <ControlSettingTable
          isParameter
          onEdit={canChange ? editParameter : null}
          onWithdraw={isCompanyActive ? handleWithdraw : null}
          rows={settings.parameters}
        />
        {waiting.map((setting) => (
          <Callout
            key={setting.key}
            title={t('setting.pendingTitle', { name: t(`setting.short.${setting.key}`) })}
            tone="warning"
          >
            {t('setting.pendingNote', {
              value: formatSettingValue(setting.key, setting.pending?.value ?? 0, t),
              current: formatSettingValue(setting.key, setting.value, t),
            })}
          </Callout>
        ))}
      </Card>
      <Card>
        <div className={styles.cardHead}>
          <h2 className={cn(styles.title, 'mindra-text-md-semibold')}>{t('setting.ceoTitle')}</h2>
        </div>
        <ControlSettingTable
          isEditOff={!settings.canEditCeoOptions}
          isParameter={false}
          onEdit={isCompanyActive ? (setting) => setEditing({ group: 'ceo', setting }) : null}
          rows={settings.ceoOptions}
        />
        {settings.canEditCeoOptions ? null : (
          <Callout title={t('setting.viewOnly')} tone="info">
            {t('setting.ceoOnly', { company })}
          </Callout>
        )}
      </Card>
      {editing?.group === 'parameter' ? (
        <ParameterDialog
          company={company}
          confirmation={editing.confirmation}
          onCancel={close}
          onDone={close}
          setting={editing.setting}
        />
      ) : null}
      {editing?.group === 'ceo' ? (
        <CeoOptionDialog onCancel={close} onDone={close} setting={editing.setting} />
      ) : null}
    </>
  );
};
