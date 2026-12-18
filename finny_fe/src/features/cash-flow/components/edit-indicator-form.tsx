import { useTranslation } from 'react-i18next';

import {
  Button,
  Callout,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

import { isToldElsewhere, useCashFlowRefusal } from '../use-cash-flow-refusal';
import { useEditIndicatorForm } from '../use-edit-indicator';
import styles from './cash-flow.module.css';
import { LineSummaryFields } from './line-summary-fields';
import { ReasonField } from './reason-field';
import { SingleChoiceFields } from './single-choice-fields';
import { SplitPartsFields } from './split-parts-fields';

import type { ICashFlowLineDetail } from '@finny/shared';

import type { TEditIndicatorSaving } from '../use-edit-indicator';
import type { TIndicatorChoices } from '../use-indicator-choices';
import type { ICashLineChoice } from './line-summary-fields';

interface IEditIndicatorFormProps {
  detail: ICashFlowLineDetail;
  saving: TEditIndicatorSaving;
  indicators: TIndicatorChoices;
  lineChoice?: ICashLineChoice;
  onClose: () => void;
}

/**
 * The form of "Sửa chỉ tiêu lưu chuyển tiền": one indicator for the line (Figma 743:75439), or its
 * parts (743:75811). A refusal is told above the fields, but 4a and 4b next to what they are about.
 */
export const EditIndicatorForm = ({
  detail,
  saving,
  indicators,
  lineChoice,
  onClose,
}: IEditIndicatorFormProps) => {
  const { t } = useTranslation('cashFlow');
  const refusal = useCashFlowRefusal();
  const { form, parts, isSplitting, startSplit, save } = useEditIndicatorForm(detail, saving);
  const { error } = saving;
  const isToldAbove = error !== null && !isToldElsewhere(error, isSplitting);
  const refusedTotalCode =
    saving.refusedTotalId === null ? null : indicators.codeOf(saving.refusedTotalId);

  return (
    <form noValidate className={styles.dialogForm} onSubmit={save}>
      <DialogHeader>
        <DialogTitle>{t('edit.title')}</DialogTitle>
        <DialogDescription>
          {isSplitting ? t('edit.splitDescription') : t('edit.description')}
        </DialogDescription>
      </DialogHeader>
      {isToldAbove ? <Callout title={refusal(error)} tone="destructive" /> : null}
      <div className={styles.fields}>
        <LineSummaryFields detail={detail} lineChoice={lineChoice} />
        {isSplitting ? (
          <SplitPartsFields
            error={error}
            form={form}
            indicators={indicators}
            lineAmount={detail.group.amount}
            parts={parts}
          />
        ) : (
          <SingleChoiceFields
            amount={detail.group.amount}
            form={form}
            indicators={indicators}
            onSplit={startSplit}
            refusedTotalCode={refusedTotalCode}
          />
        )}
        <ReasonField
          error={form.formState.errors.reason?.message}
          registration={form.register('reason')}
        />
      </div>
      <DialogFooter className={styles.dialogFooter}>
        <Button onClick={onClose} type="button" variant="outline">
          {t('form.close')}
        </Button>
        <Button disabled={saving.isSaving} type="submit">
          {saving.isSaving ? t('form.saving') : t('form.save')}
        </Button>
      </DialogFooter>
    </form>
  );
};
