import { useTranslation } from 'react-i18next';

import { useFocusAfterSend, useHoldEscape } from '@/lib';
import {
  Button,
  Callout,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

import { getCodeChangeCommandErrorText } from '../code-change-format';

interface IPartnerCodeChangeWithdrawDialogProps {
  /** The code the partner keeps. */
  oldCode: string;
  /** The code the request asked for. */
  newCode: string;
  /** The company of the request, as a refusal names it. */
  companyName: string;
  /** The withdrawal is on its way. */
  isPending: boolean;
  /** Why the last try failed, if it did. */
  error: unknown;
  /** "Rút đề nghị". */
  onConfirm: () => void;
  /** "Không" and Escape: the request stays as it is. */
  onDismiss: () => void;
}

/**
 * Asks the sender before a pending request to change a partner's code is withdrawn (design 4.10,
 * step 2, exception 3d). A withdrawal on its way cannot be called back: until it is answered,
 * neither "Không" nor Escape closes the dialog.
 */
export const PartnerCodeChangeWithdrawDialog = ({
  oldCode,
  newCode,
  companyName,
  isPending,
  error,
  onConfirm,
  onDismiss,
}: IPartnerCodeChangeWithdrawDialogProps) => {
  const { t } = useTranslation('partner');
  const { t: tCommon } = useTranslation('common');
  useHoldEscape(isPending);
  useFocusAfterSend(isPending);
  const handleOpenChange = (): void => {
    if (!isPending) onDismiss();
  };

  return (
    <Dialog open onOpenChange={handleOpenChange}>
      <DialogHeader>
        <DialogTitle>{t('codeChange.withdraw.title', { oldCode, newCode })}</DialogTitle>
        <DialogDescription>{t('codeChange.withdraw.description', { oldCode })}</DialogDescription>
      </DialogHeader>
      {error ? (
        <Callout
          tone="destructive"
          title={getCodeChangeCommandErrorText(
            error,
            { company: companyName, newCode },
            t,
            tCommon,
          )}
        />
      ) : null}
      <DialogFooter>
        <Button disabled={isPending} onClick={onDismiss} variant="outline">
          {t('codeChange.withdraw.cancel')}
        </Button>
        <Button disabled={isPending} onClick={onConfirm}>
          {isPending ? t('codeChange.withdraw.submitting') : t('codeChange.withdraw.action')}
        </Button>
      </DialogFooter>
    </Dialog>
  );
};
