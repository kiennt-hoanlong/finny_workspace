import { useTranslation } from 'react-i18next';

import {
  Button,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

import { formatCompanyLabel } from '../format';

import type { IWorkingCompany } from '@finny/shared';

interface IUnsavedChangesDialogProps {
  company: IWorkingCompany | null;
  onStay: () => void;
  onConfirm: () => void;
}

/** Asks before a change of the working company drops unsaved input (FIN-01 UC 4.3, 2a). */
export const UnsavedChangesDialog = ({
  company,
  onStay,
  onConfirm,
}: IUnsavedChangesDialogProps) => {
  const { t } = useTranslation('common');

  return (
    <Dialog onOpenChange={onStay} open={company !== null}>
      <DialogHeader>
        <DialogTitle>{t('company.unsaved.title')}</DialogTitle>
        {company ? (
          <DialogDescription>
            {t('company.unsaved.description', { company: formatCompanyLabel(company) })}
          </DialogDescription>
        ) : null}
      </DialogHeader>
      <DialogFooter>
        <Button onClick={onStay} variant="outline">
          {t('company.unsaved.stay')}
        </Button>
        <Button onClick={onConfirm}>{t('company.unsaved.confirm')}</Button>
      </DialogFooter>
    </Dialog>
  );
};
