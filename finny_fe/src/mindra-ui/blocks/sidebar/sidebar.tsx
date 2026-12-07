import { useId, useState } from 'react';

import { Tooltip } from '../../components';
import { ChevronDownIcon, ChevronUpIcon, PlusIcon } from '../../icons';
import { cn } from '../../utils';
import styles from './sidebar.module.css';

import type { ComponentProps, ComponentType, ReactNode } from 'react';

import type { TIconProps } from '../../icons';

/** `collapsed`: icons only (Figma uses it on Tablet). */
export type TSidebarMode = 'expanded' | 'collapsed';

/** Props a link component receives; spread them on the router link (react-router: `to={href}`). */
export interface ISidebarLinkProps extends ComponentProps<'a'> {
  href: string;
}

export interface ISidebarItem {
  id: string;
  label: string;
  href: string;
  icon: (props: TIconProps) => ReactNode;
}

export interface ISidebarSection {
  id: string;
  /** e.g. "Hay dùng", "Phân hệ"; shown upper case. */
  title: string;
  items: ISidebarItem[];
  /** Hint shown when the section has no item, e.g. "Ghim các chức năng hay dùng tại đây". */
  emptyText?: ReactNode;
}

const PlainLink = ({ children, ...props }: ISidebarLinkProps) => <a {...props}>{children}</a>;

interface ISidebarItemProps {
  item: ISidebarItem;
  mode: TSidebarMode;
  isActive: boolean;
  linkComponent: ComponentType<ISidebarLinkProps>;
}

/** Figma "Sidebar Item": Default / Active × Expanded / Collapsed (icon only, tooltip). */
export const SidebarItem = ({ item, mode, isActive, linkComponent: Link }: ISidebarItemProps) => {
  const { icon: ItemIcon, label, href } = item;
  const link = (
    <Link
      aria-current={isActive ? 'page' : undefined}
      aria-label={mode === 'collapsed' ? label : undefined}
      className={cn(styles.item, styles[mode], isActive && styles.active)}
      href={href}
    >
      <ItemIcon />
      {mode === 'expanded' ? <span className={styles.label}>{label}</span> : null}
    </Link>
  );
  return mode === 'collapsed' ? (
    <Tooltip content={label} side="right">
      {link}
    </Tooltip>
  ) : (
    link
  );
};

interface ISidebarSectionBlockProps {
  section: ISidebarSection;
  mode: TSidebarMode;
  activeItemId: string | undefined;
  linkComponent: ComponentType<ISidebarLinkProps>;
}

const SidebarSectionBlock = ({
  section,
  mode,
  activeItemId,
  linkComponent,
}: ISidebarSectionBlockProps) => {
  const [isOpen, setIsOpen] = useState(true);
  const contentId = useId();
  const isEmpty = section.items.length === 0;

  return (
    <div className={styles.section}>
      {mode === 'expanded' ? (
        <button
          aria-controls={contentId}
          aria-expanded={isOpen}
          className={styles.sectionToggle}
          onClick={() => setIsOpen(!isOpen)}
          type="button"
        >
          <span>{section.title}</span>
          {isOpen ? <ChevronUpIcon /> : <ChevronDownIcon />}
        </button>
      ) : (
        <hr className={styles.separator} />
      )}
      <div hidden={!isOpen} id={contentId}>
        {isEmpty && mode === 'expanded' && section.emptyText ? (
          <p className={styles.empty}>{section.emptyText}</p>
        ) : null}
        {isEmpty ? null : (
          <ul className={styles.items}>
            {section.items.map((item) => (
              <li key={item.id}>
                <SidebarItem
                  isActive={item.id === activeItemId}
                  item={item}
                  linkComponent={linkComponent}
                  mode={mode}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

type TSidebarProps = Omit<ComponentProps<'nav'>, 'children'> & {
  mode: TSidebarMode;
  sections: ISidebarSection[];
  activeItemId?: string;
  quickAddLabel?: string;
  onQuickAdd?: () => void;
  /** Router link to render items with; a plain <a> by default. */
  linkComponent?: ComponentType<ISidebarLinkProps>;
};

/** Figma "Sidebar": quick add, then sections (Hay dùng, Phân hệ) of module links. */
export const Sidebar = ({
  mode,
  sections,
  activeItemId,
  quickAddLabel,
  onQuickAdd,
  linkComponent = PlainLink,
  className,
  ...props
}: TSidebarProps) => {
  const quickAdd =
    onQuickAdd && quickAddLabel ? (
      <button
        aria-label={mode === 'collapsed' ? quickAddLabel : undefined}
        className={cn(styles.quickAdd, styles[mode])}
        onClick={onQuickAdd}
        type="button"
      >
        <PlusIcon />
        {mode === 'expanded' ? quickAddLabel : null}
      </button>
    ) : null;

  return (
    <nav className={cn(styles.sidebar, styles[mode], className)} {...props}>
      {quickAdd && mode === 'collapsed' ? (
        <Tooltip content={quickAddLabel} side="right">
          {quickAdd}
        </Tooltip>
      ) : (
        quickAdd
      )}
      {sections.map((section) => (
        <SidebarSectionBlock
          key={section.id}
          activeItemId={activeItemId}
          linkComponent={linkComponent}
          mode={mode}
          section={section}
        />
      ))}
    </nav>
  );
};
