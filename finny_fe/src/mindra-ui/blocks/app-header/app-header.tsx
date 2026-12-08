import { IconButton } from '../../components';
import groupStyles from '../../components/input/input-group.module.css';
import { CalendarIcon, ChevronDownIcon, MenuIcon, SearchIcon } from '../../icons';
import { cn } from '../../utils';
import styles from './app-header.module.css';

import type { ComponentProps, ReactNode } from 'react';

type TAppHeaderProps = Omit<ComponentProps<'header'>, 'children'> & {
  /** Logo or product name. */
  brand: ReactNode;
  /** Name of the menu button (opens the app menu / the sidebar drawer). */
  menuLabel: string;
  onMenuClick?: () => void;
  /** e.g. <AppHeaderEntity>. */
  entity?: ReactNode;
  /** e.g. <AppHeaderDataYear>; hidden on Mobile. */
  dataYear?: ReactNode;
  /** e.g. <AppHeaderSearch>. */
  search?: ReactNode;
  /** Icon buttons: notifications, help, settings. */
  actions?: ReactNode;
  /** e.g. <AppHeaderAvatar>. */
  account?: ReactNode;
};

/**
 * Figma "App Header" (Desktop / Tablet / Mobile, switched by the layout breakpoints):
 * menu, brand, legal entity, data year on the left; search, actions, account on the right.
 */
export const AppHeader = ({
  brand,
  menuLabel,
  onMenuClick,
  entity,
  dataYear,
  search,
  actions,
  account,
  className,
  ...props
}: TAppHeaderProps) => (
  <header className={cn(styles.header, className)} {...props}>
    <div className={styles.start}>
      {onMenuClick ? (
        <IconButton aria-label={menuLabel} onClick={onMenuClick} variant="ghost">
          <MenuIcon />
        </IconButton>
      ) : null}
      <div className={styles.brand}>{brand}</div>
      {entity}
      {dataYear ? <div className={styles.dataYear}>{dataYear}</div> : null}
    </div>
    <div className={styles.end}>
      {search}
      {actions}
      {account}
    </div>
  </header>
);

interface IAppHeaderEntityProps {
  /** What the button does, e.g. "Chọn pháp nhân". */
  label: string;
  /** Current legal entity. */
  name: string;
  onClick?: () => void;
}

/** Legal entity switcher: the current entity with a chevron. */
export const AppHeaderEntity = ({ label, name, onClick }: IAppHeaderEntityProps) => (
  <button
    aria-label={`${label}: ${name}`}
    className={styles.entity}
    onClick={onClick}
    type="button"
  >
    <span className={styles.entityName}>{name}</span>
    <ChevronDownIcon />
  </button>
);

/** Data year pill, e.g. "Năm dữ liệu 2026". */
export const AppHeaderDataYear = ({
  children,
  onClick,
}: {
  children: ReactNode;
  onClick?: () => void;
}) => (
  <button className={styles.yearPill} onClick={onClick} type="button">
    <CalendarIcon />
    {children}
  </button>
);

interface IAppHeaderSearchProps {
  /** Name and placeholder of the search box, e.g. "Tìm kiếm". */
  label: string;
  value?: string;
  onChange?: (value: string) => void;
  /** Where the box does not fit (Tablet, Mobile) a search button calls this instead. */
  onExpand?: () => void;
}

/** Search box on Desktop; a search button on smaller screens when onExpand is given. */
export const AppHeaderSearch = ({ label, value, onChange, onExpand }: IAppHeaderSearchProps) => (
  <>
    <div className={cn(groupStyles.group, styles.searchBox)}>
      <SearchIcon className={groupStyles.adornment} />
      <input
        aria-label={label}
        className={groupStyles.control}
        onChange={(event) => onChange?.(event.target.value)}
        placeholder={label}
        type="search"
        value={value}
      />
    </div>
    {onExpand ? (
      <IconButton
        aria-label={label}
        className={styles.searchButton}
        onClick={onExpand}
        variant="ghost"
      >
        <SearchIcon />
      </IconButton>
    ) : null}
  </>
);

interface IAppHeaderAvatarProps {
  /** e.g. "NB". */
  initials: string;
  /** e.g. "Tài khoản Nguyễn Bình". */
  label: string;
  onClick?: () => void;
}

/** Account button: initials in a primary circle. */
export const AppHeaderAvatar = ({ initials, label, onClick }: IAppHeaderAvatarProps) => (
  <button aria-label={label} className={styles.avatar} onClick={onClick} type="button">
    {initials}
  </button>
);
