import { EExchangeRateType } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { cn, GridCell, GridCustomEditCell, Select, SelectOption } from '@mindra-ui';

import { formatRate } from '../../format';
import styles from './entry-lines.module.css';

/** A box the account of the row does not use: blank, nothing to type (design 4.2, USD). */
export const OffCell = () => <GridCell />;

/** In the order of the menu of design 4.2. Every foreign line takes any of them (field 12). */
const RATE_TYPES = [
  EExchangeRateType.Actual,
  EExchangeRateType.Book,
  EExchangeRateType.Advance,
  EExchangeRateType.Contract,
] as const;

interface IRateTypeCellProps {
  label: string;
  value: EExchangeRateType | null;
  onChange: (rateType: EExchangeRateType) => void;
}

/** "Loại tỷ giá" of a line: picked by the form, changed here. */
export const RateTypeCell = ({ label, value, onChange }: IRateTypeCellProps) => {
  const { t } = useTranslation('journal');
  return (
    <GridCustomEditCell
      display={value ? t(`entryForm.foreign.rateTypes.${value}`) : ''}
      label={label}
    >
      {({ className, close }) => (
        <Select
          shouldOpenOnMount
          aria-label={label}
          className={cn(className, styles.rateType)}
          value={value ?? ''}
          onChange={(event) => {
            const chosen = RATE_TYPES.find((type) => type === event.target.value);
            if (chosen) onChange(chosen);
            close(true);
          }}
        >
          {RATE_TYPES.map((type) => (
            <SelectOption key={type} value={type}>
              {t(`entryForm.foreign.rateTypes.${type}`)}
            </SelectOption>
          ))}
        </Select>
      )}
    </GridCustomEditCell>
  );
};

/** "Tỷ giá" of a line: worked out, never typed. Blank until the line has both its amounts. */
export const RateCell = ({ rate }: { rate: string | null }) => (
  <GridCell className={styles.computed} type="number">
    {rate === null ? '' : formatRate(rate)}
  </GridCell>
);
