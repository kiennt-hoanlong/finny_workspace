import { useId } from 'react';

import { EJournalEntryInputMode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { cn, Tooltip } from '@mindra-ui';

import styles from './entry-lines.module.css';

const MODES = [EJournalEntryInputMode.Line, EJournalEntryInputMode.Pair] as const;

interface IInputModeSwitchProps {
  value: EJournalEntryInputMode;
  onChange: (mode: EJournalEntryInputMode) => void;
  /** Why the way to type the rows stays as it is; `null` while it can change (UC 4.2 bước 4). */
  lockedText: string | null;
}

/** "Kiểu nhập: Từng dòng / Cặp Nợ Có" at the right of the title of the card (D7). */
export const InputModeSwitch = ({ value, onChange, lockedText }: IInputModeSwitchProps) => {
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
            disabled={lockedText !== null}
            name={id}
            onChange={() => onChange(mode)}
            type="radio"
          />
          {t(`entryForm.mode.${mode}`)}
        </label>
      ))}
    </div>
  );
  return lockedText ? <Tooltip content={lockedText}>{group}</Tooltip> : group;
};
