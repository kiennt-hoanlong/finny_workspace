import { useTranslation } from 'react-i18next';

import { ReadGateDialog } from '@/features/approval';
import { useReadFailureText } from '@/features/list-filter';
import { useKeptRead } from '@/lib';

import { formatDeactivationWarning } from '../balance-format';
import { usePartnerBalancesQuery } from '../hooks';
import { PartnerConfirmDialog } from './partner-confirm-dialog';

import type { IPartner } from '@finny/shared';

import type { IPartnerConfirmDialogError } from './partner-confirm-dialog';

interface IDeactivatePartnerDialogProps {
  /** The question names its code, and warns of what it still has open. */
  partner: Pick<IPartner, 'id' | 'code'>;
  /** The change was sent: the dialog waits for it. */
  isPending: boolean;
  error: IPartnerConfirmDialogError | null;
  /** The same command could only be refused again (`isPartnerOutOfDate`). */
  isConfirmDisabled?: boolean;
  onConfirm: () => void;
  /** "Không", Escape or a click outside: nothing is sent. */
  onCancel: () => void;
}

/**
 * "Ngừng dùng đối tác DT00131?" (UC 4.8, step 1), with "Không" and "Ngừng dùng". What the partner
 * has open is read first, each time the question opens: with a balance or a draft left somewhere it
 * is a warning, and the button reads "Vẫn ngừng dùng" (1a, QT-11.1). Either way the button keeps the
 * primary colour: it is none of the red ones of FIN-03. `usePartnerStatusAction` sends the change.
 */
export const DeactivatePartnerDialog = ({
  partner,
  isPending,
  error,
  isConfirmDisabled,
  onConfirm,
  onCancel,
}: IDeactivatePartnerDialogProps) => {
  const { t } = useTranslation('partner');
  const getFailureText = useReadFailureText();
  const balances = useKeptRead(usePartnerBalancesQuery(partner.id));
  const title = t('detail.deactivateTitle', { code: partner.code });
  const cancelLabel = t('detail.confirmNo');

  if (!balances.data) {
    return (
      <ReadGateDialog
        closeLabel={cancelLabel}
        describeError={getFailureText}
        onClose={onCancel}
        reads={[balances]}
        title={title}
      />
    );
  }

  const warning = formatDeactivationWarning(balances.data, t);
  return (
    <PartnerConfirmDialog
      cancelLabel={cancelLabel}
      confirmLabel={t(warning === null ? 'detail.deactivate' : 'detail.deactivateAnyway')}
      description={warning ?? t('detail.deactivateDescription')}
      error={error}
      isConfirmDisabled={isConfirmDisabled}
      isPending={isPending}
      onCancel={onCancel}
      onConfirm={onConfirm}
      pendingLabel={t('form.saving')}
      title={title}
    />
  );
};
