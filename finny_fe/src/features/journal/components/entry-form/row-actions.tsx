import { useTranslation } from 'react-i18next';

import { ChevronDownIcon, ChevronUpIcon, Tooltip } from '@mindra-ui';

import styles from './entry-lines.module.css';

interface IRemoveRowActionProps {
  lineNo: number;
  canRemove: boolean;
  onRemove: () => void;
}

/** "Xóa dòng". With the fewest rows left it is dimmed and says why (UC 4.2 bước 4). */
export const RemoveRowAction = ({ lineNo, canRemove, onRemove }: IRemoveRowActionProps) => {
  const { t } = useTranslation('journal');
  const button = (
    <button
      aria-disabled={!canRemove}
      aria-label={t('entryForm.lines.removeLine', { lineNo })}
      className={styles.action}
      onClick={canRemove ? onRemove : undefined}
      type="button"
    >
      {t('entryForm.lines.remove')}
    </button>
  );
  return canRemove ? button : <Tooltip content={t('entryForm.lines.minLines')}>{button}</Tooltip>;
};

interface IDetailToggleProps {
  lineNo: number;
  isOpen: boolean;
  onToggle: () => void;
}

/** The arrow at the end of a row: opens what the row holds besides its cells. */
export const DetailToggle = ({ lineNo, isOpen, onToggle }: IDetailToggleProps) => {
  const { t } = useTranslation('journal');
  const Icon = isOpen ? ChevronUpIcon : ChevronDownIcon;
  return (
    <button
      aria-expanded={isOpen}
      aria-label={t('entryForm.lines.detailOfLine', { lineNo })}
      className={styles.action}
      onClick={onToggle}
      type="button"
    >
      <Icon />
    </button>
  );
};
