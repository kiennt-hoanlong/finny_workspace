import { useTranslation } from 'react-i18next';

import {
  Badge,
  Button,
  DataGrid,
  Dialog,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  GridBody,
  GridCell,
  GridHead,
  GridHeaderCell,
  GridRow,
} from '@mindra-ui';

import { composeRefText } from '../sample-entry-view';
import { SampleEntryCashFlowTargets } from './sample-entry-cash-flow';
import styles from './sample-entry.module.css';

import type { ISampleEntry } from '@finny/shared';

import type { TSampleEntryAction } from '../sample-entry-view';

interface ISampleEntryDetailDialogProps {
  entry: ISampleEntry;
  actions: TSampleEntryAction[];
  onAction: (action: TSampleEntryAction) => void;
  onClose: () => void;
}

const ACTION_KEYS: Record<TSampleEntryAction, string> = {
  edit: 'action.edit',
  deactivate: 'action.deactivate',
  reactivate: 'action.reactivate',
  delete: 'action.delete',
};

/**
 * The detail of an entry (4.11 bước 1): Bảng 4.11a, the lines of Bảng 4.11b, and "Sửa", "Ngừng
 * dùng", "Dùng lại", "Xóa" with their cells; "Đóng" or Esc closes it (FIN-01 mục 6 dòng 19 d).
 */
export const SampleEntryDetailDialog = ({
  entry,
  actions,
  onAction,
  onClose,
}: ISampleEntryDetailDialogProps) => {
  const { t } = useTranslation('sampleEntry');
  const facts = [
    ['field.code', entry.code],
    ['field.name', entry.name],
    ['field.voucherType', composeRefText(entry.voucherType)],
    ['field.expenseItem', composeRefText(entry.expenseItem)],
    ['field.description', entry.description ?? ''],
    ['field.keywords', entry.keywords ?? ''],
  ] as const;

  return (
    <Dialog open className={styles.dialog} onOpenChange={onClose}>
      <DialogHeader>
        <DialogTitle>{t('dialog.detailTitle', { code: entry.code })}</DialogTitle>
      </DialogHeader>
      <dl className={styles.facts}>
        {facts.map(([key, value]) => (
          <div key={key} className={styles.fact}>
            <dt className={styles.factLabel}>{t(key)}</dt>
            <dd className={styles.factValue}>{value}</dd>
          </div>
        ))}
        {entry.cashFlowTargets.length > 0 ? (
          <div className={styles.fact}>
            <dt className={styles.factLabel}>{t('field.cashFlowTargets')}</dt>
            <dd className={styles.factValue}>
              <SampleEntryCashFlowTargets targets={entry.cashFlowTargets} />
            </dd>
          </div>
        ) : null}
        <dt className={styles.factLabel}>{t('column.origin')}</dt>
        <dd className={styles.factValue}>
          <Badge variant="secondary">{t(entry.isSeeded ? 'origin.SEEDED' : 'origin.CUSTOM')}</Badge>
        </dd>
      </dl>
      <div className={styles.linesScroll}>
        <DataGrid>
          <GridHead>
            <GridRow>
              <GridHeaderCell>{t('line.lineNo')}</GridHeaderCell>
              <GridHeaderCell>{t('line.debit')}</GridHeaderCell>
              <GridHeaderCell>{t('line.credit')}</GridHeaderCell>
              <GridHeaderCell>{t('line.amountMethod')}</GridHeaderCell>
              <GridHeaderCell>{t('line.description')}</GridHeaderCell>
            </GridRow>
          </GridHead>
          <GridBody>
            {entry.lines.map((line) => (
              <GridRow key={line.lineNo}>
                <GridCell>{line.lineNo}</GridCell>
                <GridCell>{composeRefText(line.debitAccount)}</GridCell>
                <GridCell>{composeRefText(line.creditAccount)}</GridCell>
                <GridCell>{t(`amountMethod.${line.amountMethod ?? 'MANUAL'}`)}</GridCell>
                <GridCell>{line.description}</GridCell>
              </GridRow>
            ))}
          </GridBody>
        </DataGrid>
      </div>
      <DialogFooter>
        {actions.map((action) => (
          <Button
            key={action}
            onClick={() => onAction(action)}
            variant={action === 'delete' ? 'destructive' : 'outline'}
          >
            {t(ACTION_KEYS[action])}
          </Button>
        ))}
        <Button onClick={onClose} variant="outline">
          {t('action.close')}
        </Button>
      </DialogFooter>
    </Dialog>
  );
};
