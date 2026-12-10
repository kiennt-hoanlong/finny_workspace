import { useId, useState } from 'react';

import { Tooltip } from '../../components';
import { ChevronDownIcon, ChevronUpIcon, PanelLeftIcon, PlusIcon } from '../../icons';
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
  /** Collapsed: a line above every section but the first, in place of the section titles. */
  hasSeparator: boolean;
  activeItemId: string | undefined;
  linkComponent: ComponentType<ISidebarLinkProps>;
}

const SidebarSectionBlock = ({
  section,
  mode,
  hasSeparator,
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
      ) : null}
      {hasSeparator ? <hr className={styles.separator} /> : null}
      {/* A section folded while expanded still lists its items collapsed: there is no title to unfold it. */}
      <div hidden={mode === 'expanded' && !isOpen} id={contentId}>
        {isEmpty && section.emptyText ? <p className={styles.empty}>{section.emptyText}</p> : null}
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

interface ISidebarModeToggleProps {
  mode: TSidebarMode;
  label: string;
  onToggle: () => void;
}

/** Figma "Spacer" + "Collapse": the panel button at the bottom, at the row's end or centred. */
const SidebarModeToggle = ({ mode, label, onToggle }: ISidebarModeToggleProps) => {
  const button = (
    <button
      aria-label={label}
      className={cn(styles.modeToggle, styles[mode])}
      onClick={onToggle}
      type="button"
    >
      <PanelLeftIcon />
    </button>
  );
  return (
    <div className={styles.footer}>
      {mode === 'collapsed' ? (
        <Tooltip content={label} side="right">
          {button}
        </Tooltip>
      ) : (
        button
      )}
    </div>
  );
};

type TSidebarProps = Omit<ComponentProps<'nav'>, 'children'> & {
  mode: TSidebarMode;
  sections: ISidebarSection[];
  activeItemId?: string;
  quickAddLabel?: string;
  onQuickAdd?: () => void;
  /** Name of the panel button for the current mode, e.g. "Thu gọn menu" / "Mở rộng menu". */
  toggleModeLabel?: string;
  /** Shows the panel button at the bottom; the caller switches `mode`. */
  onToggleMode?: () => void;
  /** Router link to render items with; a plain <a> by default. */
  linkComponent?: ComponentType<ISidebarLinkProps>;
};

/**
 * Figma "Sidebar": quick add, then sections (Hay dùng, Phân hệ) of module links, then the
 * panel button. Collapsed, it lists only the items of non-empty sections, as icons.
 */
export const Sidebar = ({
  mode,
  sections,
  activeItemId,
  quickAddLabel,
  onQuickAdd,
  toggleModeLabel,
  onToggleMode,
  linkComponent = PlainLink,
  className,
  ...props
}: TSidebarProps) => {
  const shownSections =
    mode === 'collapsed' ? sections.filter((section) => section.items.length > 0) : sections;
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
      {shownSections.map((section, index) => (
        <SidebarSectionBlock
          key={section.id}
          activeItemId={activeItemId}
          hasSeparator={mode === 'collapsed' && index > 0}
          linkComponent={linkComponent}
          mode={mode}
          section={section}
        />
      ))}
      {onToggleMode && toggleModeLabel ? (
        <SidebarModeToggle label={toggleModeLabel} mode={mode} onToggle={onToggleMode} />
      ) : null}
    </nav>
  );
};
