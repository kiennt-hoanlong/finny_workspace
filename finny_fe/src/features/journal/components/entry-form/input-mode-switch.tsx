import { useId } from 'react';

import { EJournalEntryInputMode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { cn, Tooltip } from '@mindra-ui';

import styles from './entry-lines.module.css';

const MODES = [EJournalEntryInputMode.Line, EJournalEntryInputMode.Pair] as const;

interface IInputModeSwitchProps {
  value: EJournalEntryInputMode;
  onChange: (mode: EJournalEntryInputMode) => void;
  /** Rows hold something: the way to type them stays (UC 4.2 bước 4). */
  isLocked: boolean;
  /** Why it is locked, when not for the rows: "Cặp Nợ Có" is in dong only (chốt 18/12). */
  lockedText?: string;
}

/** "Kiểu nhập: Từng dòng / Cặp Nợ Có" at the right of the title of the card (D7). */
export const InputModeSwitch = ({
  value,
  onChange,
  isLocked,
  lockedText,
}: IInputModeSwitchProps) => {
  const { t } = useTranslation('journal');
  const id = useId();
  const group = (
    <div
      aria-labelledby={`${id}-label`}
      className={cn(styles.mode, 'mindra-text-xs-regular')}
      role="radiogroup"
    >
      <span className={styles.modeLabel} id={`${id}-label`}>
        {t('entryForm.mode.label')}
      </span>
      {MODES.map((mode) => (
        <label key={mode} className={styles.modeOption}>
          <input
            checked={value === mode}
            disabled={isLocked}
            name={id}
            onChange={() => onChange(mode)}
            type="radio"
          />
          {t(`entryForm.mode.${mode}`)}
        </label>
      ))}
    </div>
  );
  return isLocked ? (
    <Tooltip content={lockedText ?? t('entryForm.mode.locked')}>{group}</Tooltip>
  ) : (
    group
  );
};
