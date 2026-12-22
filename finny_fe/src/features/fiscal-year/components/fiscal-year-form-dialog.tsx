import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { Button, Callout, Dialog, DialogFooter, DialogHeader, DialogTitle } from '@mindra-ui';

import {
  getLockedDescriptionKey,
  getMonthlyPeriods,
  toCreateFormValues,
  toEditFormValues,
} from '../fiscal-year-view';
import { useFiscalYearDefaultsQuery } from '../hooks';
import { FISCAL_YEAR_PATTERN } from '../schemas';
import { useFiscalYearErrorText } from '../use-fiscal-year-error-text';
import { composeEditWrite, composeOpenWrite } from '../use-fiscal-year-save';
import { FiscalYearForm } from './fiscal-year-form';

import type { IFiscalYearDefaults, IFiscalYearDetail } from '@finny/shared';
import type { ReactNode } from 'react';

import type { TFiscalYearFormValues } from '../schemas';

interface IFormDefaultsProps {
  title: string;
  onClose: () => void;
  children: (defaults: IFiscalYearDefaults) => ReactNode;
}

/**
 * Reads what a form needs before it opens: the year to fill, and whether the user may choose the
 * first period (QT-14.1 a). A read that fails says so in the dialog's place.
 */
const FormDefaults = ({ title, onClose, children }: IFormDefaultsProps) => {
  const { t } = useTranslation('fiscalYear');
  const errorText = useFiscalYearErrorText();
  const { data, error } = useFiscalYearDefaultsQuery();

  if (data) return children(data);
  if (!error) return null;
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
      </DialogHeader>
      <Callout title={errorText(error)} tone="destructive" />
      <DialogFooter>
        <Button onClick={onClose} variant="outline">
          {t('action.cancel')}
        </Button>
      </DialogFooter>
    </Dialog>
  );
};

interface IOpenFiscalYearDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onOpened: (created: IFiscalYearDetail) => void;
}

/** "Mở năm tài chính" (UC 4.3 bước 2 to 7), filled with the next year, or this year (3a). */
export const OpenFiscalYearDialog = ({ isOpen, onClose, onOpened }: IOpenFiscalYearDialogProps) => {
  const { t } = useTranslation('fiscalYear');
  const companyName = useSessionQuery().data?.activeCompany?.name ?? '';

  if (!isOpen) return null;

  const describeFor =
    (defaults: IFiscalYearDefaults) =>
    ({ year, startDate, endDate }: TFiscalYearFormValues): string | null => {
      const count = getMonthlyPeriods(startDate, endDate).length;
      // Nothing to promise while the year or the dates are half typed.
      if (count === 0 || !FISCAL_YEAR_PATTERN.test(year)) return null;
      return defaults.isFirstYear
        ? t('dialog.openFirstDescription', { company: companyName, count, year })
        : t('dialog.openNextDescription', { company: companyName, count });
    };

  return (
    <FormDefaults onClose={onClose} title={t('dialog.openTitle')}>
      {(defaults) => (
        <FiscalYearForm
          datesBase={defaults}
          defaultValues={toCreateFormValues(defaults)}
          describe={describeFor(defaults)}
          onClose={onClose}
          onSaved={onOpened}
          title={t('dialog.openTitle')}
          write={composeOpenWrite(defaults)}
          rules={{
            isFirstYear: defaults.isFirstYear,
            canChooseFirstPeriod: defaults.canChooseFirstPeriod,
            areDatesLocked: false,
            isFirstPeriodLocked: false,
            isStatementsChangePending: false,
            filledStartDate: defaults.startDate,
          }}
        />
      )}
    </FormDefaults>
  );
};

interface IEditFiscalYearDialogProps {
  year: IFiscalYearDetail;
  onClose: () => void;
  /** `isSent`: the issue date or the statements wait for the CEO (3c). */
  onSaved: (saved: IFiscalYearDetail, isSent: boolean) => void;
}

/**
 * "Sửa" of a year (UC 4.3 luồng sửa 1 to 3), in the layout of "Mở năm tài chính" (issue #9). The
 * fields a rule locks are read only: the year and its dates (QT-15 c), the first period
 * (QT-14.1 a, e), and the issue date and statements while a change of them waits for the CEO
 * (3c, QT-93 f).
 */
export const EditFiscalYearDialog = ({ year, onClose, onSaved }: IEditFiscalYearDialogProps) => {
  const { t } = useTranslation('fiscalYear');
  const title = t('dialog.editTitle', { year: year.year });
  const lockedKey = getLockedDescriptionKey(year);

  return (
    <FormDefaults onClose={onClose} title={title}>
      {({ canChooseFirstPeriod }) => (
        <FiscalYearForm
          datesBase={year}
          defaultValues={toEditFormValues(year)}
          describe={() => (lockedKey ? t(lockedKey) : null)}
          onClose={onClose}
          onSaved={onSaved}
          savedYear={year}
          title={title}
          write={composeEditWrite(year)}
          rules={{
            isFirstYear: year.isFirstYear,
            canChooseFirstPeriod,
            areDatesLocked: year.areDatesLocked,
            isFirstPeriodLocked: year.isFirstPeriodLocked,
            isStatementsChangePending: year.pendingStatementsChange !== null,
            filledStartDate: null,
          }}
        />
      )}
    </FormDefaults>
  );
};
