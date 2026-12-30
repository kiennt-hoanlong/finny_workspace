import { useTranslation } from 'react-i18next';

import { isToldElsewhere, useCashFlowRefusal } from '../use-cash-flow-refusal';
import { useEditIndicatorForm } from '../use-edit-indicator';
import { useLeaveStep } from '../use-leave-step';
import { CashFlowFormDialog } from './cash-flow-form-dialog';
import { LineSummaryFields } from './line-summary-fields';
import { ReasonField } from './reason-field';
import { SingleChoiceFields } from './single-choice-fields';
import { SplitPartsFields } from './split-parts-fields';

import type { ICashFlowLineDetail } from '@finny/shared';

import type { TIndicatorChoices } from '../use-indicator-choices';
import type { ICashLineChoice } from './line-summary-fields';

interface IEditIndicatorFormProps {
  /** As it was read last: the form itself goes on from what was read first. */
  detail: ICashFlowLineDetail;
  indicators: TIndicatorChoices;
  lineChoice?: ICashLineChoice;
  onClose: () => void;
  onForbidden: () => void;
}

/**
 * The form of "Sửa chỉ tiêu lưu chuyển tiền": one indicator for the line (Figma 1665:234292), or
 * its parts (1665:234397). A refusal is told above the fields, but 4a and 4b next to what they are
 * about. With something typed, "Hủy", Esc and another "Dòng tiền" ask first (1818:450920).
 */
export const EditIndicatorForm = ({
  detail,
  indicators,
  lineChoice,
  onClose,
  onForbidden,
}: IEditIndicatorFormProps) => {
  const { t } = useTranslation('cashFlow');
  const describeRefusal = useCashFlowRefusal('edit');
  const edit = useEditIndicatorForm({ detail, onSaved: onClose, onForbidden });
  const { error, form, isSaving, isSplitting } = edit;
  const { leave, question } = useLeaveStep(edit.isDirty);
  const isToldAbove = error !== null && !isToldElsewhere(error, isSplitting);
  const otherLine = lineChoice && {
    ...lineChoice,
    onChange: (lineId: string): void => leave(() => lineChoice.onChange(lineId)),
  };

  return (
    <CashFlowFormDialog
      description={isSplitting ? t('edit.splitDescription') : t('edit.description')}
      isSaving={isSaving}
      onCancel={() => leave(onClose)}
      onSubmit={edit.save}
      question={question}
      refusal={isToldAbove ? describeRefusal(error) : null}
      title={t('edit.title')}
      width={isSplitting ? 'split' : 'edit'}
    >
      <LineSummaryFields detail={detail} isDisabled={isSaving} lineChoice={otherLine} />
      {isSplitting ? (
        <SplitPartsFields edit={edit} indicators={indicators} />
      ) : (
        <SingleChoiceFields edit={edit} indicators={indicators} />
      )}
      <ReasonField
        error={form.formState.errors.reason?.message}
        registration={form.register('reason')}
      />
    </CashFlowFormDialog>
  );
};
