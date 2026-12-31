import { EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { LeaveFormQuestion } from '@/features/approval';
import { useSessionQuery } from '@/features/auth';
import { findFileRefusal, getLostFile, isRefusedForItself } from '@/features/stored-file';
import {
  getStandingRefusal,
  hasErrorCode,
  useFocusAfterSend,
  useFormLeave,
  useIsMounted,
} from '@/lib';
import {
  Button,
  Callout,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

import {
  getFiscalYearErrorField,
  getFiscalYearErrorSourceFields,
  splitFiscalYearError,
} from '../fiscal-year-error-text';
import { dropStatementsWithoutDate } from '../fiscal-year-view';
import { useFiscalYearErrorText } from '../use-fiscal-year-error-text';
import { useFiscalYearForm } from '../use-fiscal-year-form';
import { useFiscalYearSave } from '../use-fiscal-year-save';
import { FiscalYearApprovalSend } from './fiscal-year-approval-send';
import { FiscalYearConfirmDialog } from './fiscal-year-confirm-dialog';
import { FiscalYearNoticeFields } from './fiscal-year-notice-fields';
import { FiscalYearPeriodFields } from './fiscal-year-period-fields';
import styles from './fiscal-year.module.css';

import type { IFiscalYearDetail } from '@finny/shared';

import type { TFiscalYearFormValues } from '../schemas';
import type { IFiscalYearDatesBase, IFiscalYearFormRules } from '../types';
import type { TWriteFiscalYear } from '../use-fiscal-year-save';

interface IFiscalYearFormProps {
  title: string;
  /** The line under the title, from what the form holds now; `null` for none. */
  describe?: (values: TFiscalYearFormValues) => string | null;
  defaultValues: TFiscalYearFormValues;
  datesBase: IFiscalYearDatesBase;
  rules: IFiscalYearFormRules;
  /** "Sửa": the year as saved, whose files download. */
  savedYear?: IFiscalYearDetail;
  write: TWriteFiscalYear;
  onClose: () => void;
  /** `isSent`: the change waits for the CEO (4.3 3c) rather than saved. `isLeft`: the form was closed meanwhile. */
  onSaved: (saved: IFiscalYearDetail, isSent: boolean, isLeft: boolean) => void;
}

/** The file a field of the form holds, for the sentences about it; `null` for any other field. */
const readFormFile = (value: TFiscalYearFormValues[keyof TFiscalYearFormValues]) =>
  typeof value === 'object' ? value : null;

/** The fields that make the span of a year, which the line under the title counts periods from. */
const SPAN_FIELDS = ['year', 'startDate', 'endDate'] as const;

/**
 * The dialog of "Mở năm tài chính" and of "Sửa" (Bảng 4.3 in the layout of Figma 673:136898),
 * with its two questions: the unusual first year (5d, 5e1) and leaving typed data (issue #8).
 * Lives only while the dialog is open, with what was typed in it.
 */
export const FiscalYearForm = ({
  title,
  describe,
  defaultValues,
  datesBase,
  rules,
  savedYear,
  write,
  onClose,
  onSaved,
}: IFiscalYearFormProps) => {
  const { t } = useTranslation('fiscalYear');
  const errorText = useFiscalYearErrorText();
  const companyName = useSessionQuery().data?.activeCompany?.name ?? '';
  const { form, isDirty, ...handlers } = useFiscalYearForm(defaultValues, datesBase);
  const leaving = useFormLeave({ isDirty, onClose });
  const isMounted = useIsMounted();
  // Saved: the periods of a year just opened show next, and nothing is asked before them.
  const handleSaved = (saved: IFiscalYearDetail, isSent: boolean): void => {
    leaving.release();
    onSaved(saved, isSent, !isMounted());
  };
  const { save, sendForApproval, refresh } = useFiscalYearSave(write, (saved) =>
    handleSaved(saved, false),
  );
  const { errors } = form.formState;
  const values = form.watch();

  // 5d: the backend saved nothing and wants the question answered first.
  const isAskingToConfirm = hasErrorCode(
    save.error,
    EApiErrorCode.FirstFiscalYearConfirmationRequired,
  );
  // 3c: nothing saved; the change goes through the send dialog.
  const isAskingApproval = hasErrorCode(save.error, EApiErrorCode.FsIssueChangeNeedsApproval);
  const lostFile = getLostFile(save.error);
  // Asked in a dialog, or said at the file.
  const isAnswered =
    isAskingToConfirm || isAskingApproval || lostFile !== null || isRefusedForItself(save.error);
  const refusal = save.error && !isAnswered ? save.error : null;
  const refusals = refusal ? splitFiscalYearError(refusal) : [];
  const wholeYearRefusal = getStandingRefusal(
    form.formState,
    refusals.find((part) => getFiscalYearErrorField(part) === null),
  );
  // A sentence under a field stays while the values it is about are the ones that were refused.
  const refused = save.variables?.values;
  const refusalOf = (name: keyof TFiscalYearFormValues): unknown =>
    refusals.find(
      (part) =>
        getFiscalYearErrorField(part) === name &&
        getFiscalYearErrorSourceFields(part).every(
          (source) => refused?.[source] === values[source],
        ),
    );
  const errorOf = (name: keyof TFiscalYearFormValues): string | null => {
    const held = readFormFile(values[name]);
    const refusedFile = findFileRefusal(save.error, held?.file);
    const message = errors[name]?.message ?? (refusedFile ? `error.${refusedFile}` : null);
    // A file not taken is named (5g, 3e): the field holds the file picked. A date that is no real
    // day is named by its label (MSG-CHUNG-16).
    if (message) return t(message, { name: held?.fileName, field: t(`field.${name}`) });
    const refusedHere = refusalOf(name);
    return refusedHere ? errorText(refusedHere) : null;
  };
  // No number of periods is promised beside a sentence about the year or its dates.
  const hasSpanError = SPAN_FIELDS.some((name) => errorOf(name) !== null);
  const description = hasSpanError ? null : (describe?.(values) ?? null);

  const submit = (isConfirmed: boolean) =>
    form.handleSubmit((checked) =>
      save.mutate({ values: dropStatementsWithoutDate(checked), isConfirmed }),
    );
  const handleConfirm = (): void => {
    void submit(true)();
  };
  useFocusAfterSend(save.isPending);

  return (
    <>
      <Dialog open className={styles.dialog} onOpenChange={leaving.requestClose}>
        <form noValidate className={styles.dialogForm} onSubmit={submit(false)}>
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            {description ? <DialogDescription>{description}</DialogDescription> : null}
          </DialogHeader>
          <div className={styles.formFields}>
            <FiscalYearPeriodFields
              companyName={companyName}
              errorOf={errorOf}
              form={form}
              handlers={handlers}
              rules={rules}
            />
            <FiscalYearNoticeFields
              errorOf={errorOf}
              form={form}
              handlers={handlers}
              lostFile={lostFile}
              savedYear={savedYear}
            />
          </div>
          {wholeYearRefusal ? (
            <Callout title={errorText(wholeYearRefusal)} tone="destructive" />
          ) : null}
          <DialogFooter>
            <Button onClick={leaving.requestClose} type="button" variant="outline">
              {t('action.cancel')}
            </Button>
            <Button disabled={save.isPending} type="submit">
              {t('action.save')}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
      {isAskingApproval ? (
        <FiscalYearApprovalSend
          onCancel={() => save.reset()}
          send={sendForApproval}
          year={Number(values.year)}
          onSent={(saved) => {
            void refresh().then(() => handleSaved(saved, true));
          }}
        />
      ) : null}
      <FiscalYearConfirmDialog
        cancelLabel={t('action.no')}
        confirmLabel={t('action.confirmOpen')}
        isOpen={isAskingToConfirm}
        onCancel={() => save.reset()}
        onConfirm={handleConfirm}
        question={t('dialog.unusualFirstYear')}
      />
      <LeaveFormQuestion {...leaving.question} />
    </>
  );
};
