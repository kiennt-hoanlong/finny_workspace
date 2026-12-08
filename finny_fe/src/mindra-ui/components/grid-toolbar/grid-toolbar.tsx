import {
  ColumnsIcon,
  DownloadIcon,
  FilterIcon,
  PlusIcon,
  RefreshIcon,
  SearchIcon,
  SlidersIcon,
} from '../../icons';
import { cn } from '../../utils';
import { Button } from '../button';
import { IconButton } from '../icon-button';
import groupStyles from '../input/input-group.module.css';
import { Tooltip } from '../tooltip';
import styles from './grid-toolbar.module.css';

import type { ReactNode } from 'react';

import type { TIconProps } from '../../icons';

export interface IGridToolbarLabels {
  search: string;
  refresh: string;
  filter: string;
  columns: string;
  export: string;
  settings: string;
  add: string;
}

interface IGridToolbarProps {
  labels: IGridToolbarLabels;
  searchValue?: string;
  defaultSearchValue?: string;
  onSearchChange?: (value: string) => void;
  /** Each action shows only when its handler is given. */
  onRefresh?: () => void;
  onFilter?: () => void;
  onColumns?: () => void;
  onExport?: () => void;
  onSettings?: () => void;
  onAdd?: () => void;
  className?: string;
}

interface IToolbarAction {
  key: keyof IGridToolbarLabels;
  Icon: (props: TIconProps) => ReactNode;
  onClick: (() => void) | undefined;
}

/** Figma "Grid Toolbar": search on the left; refresh, filter, columns, export, settings, Add. */
export const GridToolbar = ({
  labels,
  searchValue,
  defaultSearchValue,
  onSearchChange,
  onRefresh,
  onFilter,
  onColumns,
  onExport,
  onSettings,
  onAdd,
  className,
}: IGridToolbarProps) => {
  const actions: IToolbarAction[] = [
    { key: 'refresh', Icon: RefreshIcon, onClick: onRefresh },
    { key: 'filter', Icon: FilterIcon, onClick: onFilter },
    { key: 'columns', Icon: ColumnsIcon, onClick: onColumns },
    { key: 'export', Icon: DownloadIcon, onClick: onExport },
    { key: 'settings', Icon: SlidersIcon, onClick: onSettings },
  ];

  return (
    <div className={cn(styles.toolbar, className)}>
      <div className={cn(groupStyles.group, styles.search)}>
        <SearchIcon className={groupStyles.adornment} />
        <input
          aria-label={labels.search}
          className={groupStyles.control}
          defaultValue={defaultSearchValue}
          onChange={(event) => onSearchChange?.(event.target.value)}
          placeholder={labels.search}
          type="search"
          value={searchValue}
        />
      </div>
      <div className={styles.actions}>
        {actions.map(({ key, Icon, onClick }) =>
          onClick ? (
            <Tooltip key={key} content={labels[key]}>
              <IconButton aria-label={labels[key]} onClick={onClick} variant="ghost">
                <Icon />
              </IconButton>
            </Tooltip>
          ) : null,
        )}
        {onAdd ? (
          <Button onClick={onAdd}>
            <PlusIcon />
            {labels.add}
          </Button>
        ) : null}
      </div>
    </div>
  );
};
