import { EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { ReadGateDialog } from '@/features/approval';
import { hasErrorCode, useKeptRead } from '@/lib';

import { useCashFlowLineQuery } from '../hooks';
import { useCashFlowRefusal } from '../use-cash-flow-refusal';
import { useIndicatorChoices } from '../use-indicator-choices';
import { EditIndicatorForm } from './edit-indicator-form';

import type { ICashLineChoice } from './line-summary-fields';

interface IEditIndicatorDialogProps {
  /** The line to change; `null` while the box is closed. */
  lineId: string | null;
  onClose: () => void;
  /** A save refused for want of "Ghi sổ": the page opens "Không có quyền" (K7). */
  onForbidden: () => void;
  /** From an entry with several cash lines: "Dòng tiền" picks the line (chốt 6b V3). */
  lineChoice?: Omit<ICashLineChoice, 'lineId'>;
}

type TOpenDialogProps = Omit<IEditIndicatorDialogProps, 'lineId'> & { lineId: string };

/** "Dòng tiền này không còn": the box tells it as the refusal of its own "Lưu". */
const isLineGone = (error: unknown): boolean =>
  hasErrorCode(error, EApiErrorCode.CashFlowLineNotFound);

/** Reads the line each time the box opens (route 6.5), then shows its form. */
const OpenDialog = ({ lineId, lineChoice, onClose, onForbidden }: TOpenDialogProps) => {
  const { t } = useTranslation('cashFlow');
  const describeFailure = useCashFlowRefusal('read');
  const line = useKeptRead(useCashFlowLineQuery(lineId), {
    isKeptWhenRefused: true,
    isToldByScreen: isLineGone,
  });
  const indicators = useIndicatorChoices();

  if (line.data && indicators.read.data) {
    return (
      <EditIndicatorForm
        detail={line.data}
        indicators={indicators}
        lineChoice={lineChoice ? { ...lineChoice, lineId } : undefined}
        onClose={onClose}
        onForbidden={onForbidden}
      />
    );
  }
  return (
    <ReadGateDialog
      closeLabel={t('form.close')}
      describeError={describeFailure}
      onClose={onClose}
      reads={[line, indicators.read]}
      title={t('edit.title')}
    />
  );
};

/**
 * "Sửa chỉ tiêu lưu chuyển tiền" (FIN-13 UC 4.14 bước 3, 4), from a row of "Dòng tiền" and from the
 * card "Lưu chuyển tiền" of an entry. Saved: the box closes and the lists of cash lines and the
 * entry are read again (the write hooks do that).
 */
export const EditIndicatorDialog = ({ lineId, ...rest }: IEditIndicatorDialogProps) =>
  // Keyed by the line: what was typed for one line is not carried on to the next one picked.
  lineId === null ? null : <OpenDialog key={lineId} lineId={lineId} {...rest} />;
