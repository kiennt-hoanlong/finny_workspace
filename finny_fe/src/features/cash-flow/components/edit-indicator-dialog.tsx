import { useTranslation } from 'react-i18next';

import {
  Button,
  Callout,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Skeleton,
} from '@mindra-ui';

import { useCashFlowLineQuery } from '../hooks';
import { useCashFlowRefusal } from '../use-cash-flow-refusal';
import { useEditIndicatorSaving } from '../use-edit-indicator';
import { useIndicatorChoices } from '../use-indicator-choices';
import styles from './cash-flow.module.css';
import { EditIndicatorForm } from './edit-indicator-form';

import type { ICashFlowLineDetail } from '@finny/shared';

import type { ICashLineChoice } from './line-summary-fields';

interface IEditIndicatorDialogProps {
  /** The line to change; `null` while the box is closed. */
  lineId: string | null;
  onClose: () => void;
  /** A save refused for want of "Ghi sổ": the page opens "Không có quyền" (Figma 1475:298581). */
  onForbidden: () => void;
  /** From an entry with several cash lines: "Dòng tiền" picks the line (chốt 6b V3). */
  lineChoice?: Omit<ICashLineChoice, 'lineId'>;
}

/** What the line was when read: a form started from older versions starts over (4c). */
const signatureOf = ({ version, group }: ICashFlowLineDetail): string =>
  [version, ...group.parts.map((part) => `${part.id}:${part.version}`)].join('|');

type TEditIndicatorContentProps = Omit<IEditIndicatorDialogProps, 'lineId'> & { lineId: string };

/** Reads the line each time the box opens (route 6.5), then shows its form. */
const EditIndicatorContent = ({
  lineId,
  lineChoice,
  onClose,
  onForbidden,
}: TEditIndicatorContentProps) => {
  const { t } = useTranslation('cashFlow');
  const refusal = useCashFlowRefusal();
  const line = useCashFlowLineQuery(lineId);
  const indicators = useIndicatorChoices();
  const saving = useEditIndicatorSaving({ onSaved: onClose, onForbidden });

  if (line.data && !indicators.isPending) {
    return (
      <EditIndicatorForm
        key={signatureOf(line.data)}
        detail={line.data}
        indicators={indicators}
        lineChoice={lineChoice ? { ...lineChoice, lineId } : undefined}
        onClose={onClose}
        saving={saving}
      />
    );
  }
  return (
    <>
      <DialogHeader>
        <DialogTitle>{t('edit.title')}</DialogTitle>
        <DialogDescription>{t('edit.description')}</DialogDescription>
      </DialogHeader>
      {line.isError ? (
        <Callout title={refusal(line.error)} tone="destructive" />
      ) : (
        <Skeleton className={styles.loadingBlock} />
      )}
      <DialogFooter className={styles.dialogFooter}>
        <Button onClick={onClose} variant="outline">
          {t('form.close')}
        </Button>
      </DialogFooter>
    </>
  );
};

/**
 * "Sửa chỉ tiêu lưu chuyển tiền" (FIN-13 UC 4.14 bước 2 to 4), from a row of "Dòng tiền" and from
 * the card "Lưu chuyển tiền" of an entry. Saved: the box closes and the lists of cash lines and
 * the entry are read again (the write hooks do that).
 */
export const EditIndicatorDialog = ({ lineId, ...rest }: IEditIndicatorDialogProps) => (
  <Dialog className={styles.editDialog} onOpenChange={rest.onClose} open={lineId !== null}>
    {/* Keyed by the line: a refusal about one line is not shown on the next one picked. */}
    {lineId === null ? null : <EditIndicatorContent key={lineId} lineId={lineId} {...rest} />}
  </Dialog>
);
