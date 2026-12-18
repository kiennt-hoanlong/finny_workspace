import { EEntrySide } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { cn, formatVnNumber, GridCell, GridCustomEditCell, Select, SelectOption } from '@mindra-ui';

import styles from './entry-lines.module.css';

import type { EExchangeRateType } from '@finny/shared';

import type { TEntryLineFormValues } from '../../form-schemas';

/** A box the account of the row does not use: grey, nothing to type (design 4.2, USD). */
export const OffCell = () => <GridCell className={styles.off} />;

interface IRateTypeCellProps {
  label: string;
  value: EExchangeRateType | null;
  options: EExchangeRateType[];
  onChange: (rateType: EExchangeRateType) => void;
}

/** "Loại tỷ giá" of a line (QT-15 d): a menu of the types its side allows. */
export const RateTypeCell = ({ label, value, options, onChange }: IRateTypeCellProps) => {
  const { t } = useTranslation('journal');
  return (
    <GridCustomEditCell
      display={value ? t(`entryForm.foreign.rateTypes.${value}`) : ''}
      label={label}
    >
      {({ className, close }) => (
        <Select
          aria-label={label}
          className={className}
          value={value ?? ''}
          onChange={(event) => {
            const chosen = options.find((option) => option === event.target.value);
            if (chosen) onChange(chosen);
            close(true);
          }}
        >
          {options.map((option) => (
            <SelectOption key={option} value={option}>
              {t(`entryForm.foreign.rateTypes.${option}`)}
            </SelectOption>
          ))}
        </Select>
      )}
    </GridCustomEditCell>
  );
};

interface IDongCellProps {
  line: TEntryLineFormValues;
  side: EEntrySide;
  lineNo: number;
  onSwitch: () => void;
}

/**
 * "Số tiền Nợ" or "Số tiền Có" of a line in a foreign currency: worked out, not typed (QT-15 i).
 * The cell of the other side moves the line there when clicked (chốt 18/12, chờ designer).
 */
export const DongCell = ({ line, side, lineNo, onSwitch }: IDongCellProps) => {
  const { t } = useTranslation('journal');
  if (line.side === side) {
    const amount = side === EEntrySide.Debit ? line.debit : line.credit;
    return (
      <GridCell className={styles.computed} type="number">
        {amount === null ? '' : formatVnNumber(amount, 0)}
      </GridCell>
    );
  }
  const column = t(side === EEntrySide.Debit ? 'entryForm.lines.debit' : 'entryForm.lines.credit');
  return (
    <GridCell className={styles.switchCell}>
      <button
        aria-label={t('entryForm.foreign.switchSide', { lineNo, column })}
        className={cn(styles.switchSide)}
        onClick={onSwitch}
        type="button"
      />
    </GridCell>
  );
};
