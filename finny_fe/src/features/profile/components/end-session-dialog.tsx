import { useTranslation } from 'react-i18next';

import { Button, Dialog, DialogFooter, DialogHeader, DialogTitle } from '@mindra-ui';

import { SESSION_DEVICE_LABEL_KEYS } from '../format';

import type { IProfileSession } from '@finny/shared';

interface IEndSessionDialogProps {
  /** The session asked about; `null` keeps the dialog closed. */
  session: IProfileSession | null;
  isPending: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

/** Asks before another session of the user is ended (FIN-01 UC 4.2, step 4). */
export const EndSessionDialog = ({
  session,
  isPending,
  onCancel,
  onConfirm,
}: IEndSessionDialogProps) => {
  const { t } = useTranslation('profile');
  const device = session ? t(SESSION_DEVICE_LABEL_KEYS[session.device]) : '';
  const question = session?.ip
    ? t('sessions.confirm', { device, ip: session.ip })
    : t('sessions.confirmWithoutIp', { device });

  return (
    <Dialog onOpenChange={onCancel} open={session !== null}>
      <DialogHeader>
        <DialogTitle>{question}</DialogTitle>
      </DialogHeader>
      <DialogFooter>
        <Button onClick={onCancel} variant="outline">
          {t('sessions.cancel')}
        </Button>
        <Button disabled={isPending} onClick={onConfirm}>
          {isPending ? t('sessions.ending') : t('sessions.submit')}
        </Button>
      </DialogFooter>
    </Dialog>
  );
};
