import { ChevronDownIcon } from '../../icons';
import { cn } from '../../utils';
import { Menu, MenuItem } from '../menu';
import styles from './page-size-select.module.css';

interface IPageSizeSelectProps {
  value: number;
  options: number[];
  onValueChange: (value: number) => void;
  /** Name of the select and its menu, e.g. "Số dòng/trang"; the value is read after it. */
  label: string;
  /** For a visible <label htmlFor>. */
  id?: string;
  className?: string;
}

/**
 * Figma "Page Size Select": input-looking button with the rows per page; opens Figma
 * "Menu / Số dòng" above itself, the current size checked.
 */
export const PageSizeSelect = ({
  value,
  options,
  onValueChange,
  label,
  id,
  className,
}: IPageSizeSelectProps) => (
  <Menu
    label={label}
    side="top"
    trigger={
      <button
        aria-label={`${label}: ${value}`}
        className={cn(styles.trigger, className)}
        id={id}
        type="button"
      >
        <span className={styles.value}>{value}</span>
        <ChevronDownIcon />
      </button>
    }
  >
    {options.map((option) => (
      <MenuItem
        key={option}
        checked={option === value}
        onSelect={() => onValueChange(option)}
        type="radio"
      >
        {option}
      </MenuItem>
    ))}
  </Menu>
);
