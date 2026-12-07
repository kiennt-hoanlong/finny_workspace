import { useId } from 'react';

import { useControllableState } from '../../hooks';
import { cn } from '../../utils';
import { getPanelId, getTabId, TabsContext, useTabsContext } from './tabs-context';
import styles from './tabs.module.css';

import type { ComponentProps, KeyboardEvent } from 'react';

/** `block`: Figma "Tabs" (segmented). `line`: Figma "Tab Line" (underlined, voucher forms). */
export type TTabsVariant = 'block' | 'line';

type TTabsProps = Omit<ComponentProps<'div'>, 'defaultValue' | 'onChange'> & {
  value?: string;
  defaultValue: string;
  onValueChange?: (value: string) => void;
};

export const Tabs = ({ value, defaultValue, onValueChange, ...props }: TTabsProps) => {
  const baseId = useId();
  const [current, setValue] = useControllableState({
    value,
    defaultValue,
    onChange: onValueChange,
  });
  return (
    <TabsContext value={{ value: current, setValue, baseId }}>
      <div {...props} />
    </TabsContext>
  );
};

const KEY_STEPS: Record<string, (index: number, count: number) => number> = {
  ArrowRight: (index, count) => (index + 1) % count,
  ArrowLeft: (index, count) => (index - 1 + count) % count,
  Home: () => 0,
  End: (_index, count) => count - 1,
};

/** Arrow keys, Home and End move to a tab and select it (automatic activation). */
const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
  const step = KEY_STEPS[event.key];
  const list = event.currentTarget.closest('[role="tablist"]');
  if (!step || !list) return;
  const tabs = [...list.querySelectorAll<HTMLButtonElement>('[role="tab"]:not(:disabled)')];
  const index = tabs.indexOf(event.currentTarget);
  const next = tabs[step(Math.max(index, 0), tabs.length)];
  if (!next) return;
  event.preventDefault();
  next.focus();
  next.click();
};

type TTabsListProps = ComponentProps<'div'> & { variant?: TTabsVariant };

export const TabsList = ({ className, variant = 'block', ...props }: TTabsListProps) => (
  <div className={cn(styles.list, styles[variant], className)} role="tablist" {...props} />
);

type TTabsTriggerProps = Omit<ComponentProps<'button'>, 'value'> & { value: string };

export const TabsTrigger = ({ className, value, ...props }: TTabsTriggerProps) => {
  const { value: selected, setValue, baseId } = useTabsContext();
  const isSelected = selected === value;
  return (
    <button
      aria-controls={getPanelId(baseId, value)}
      aria-selected={isSelected}
      className={cn(styles.trigger, className)}
      id={getTabId(baseId, value)}
      onClick={() => setValue(value)}
      onKeyDown={handleTabKeyDown}
      role="tab"
      tabIndex={isSelected ? 0 : -1}
      type="button"
      {...props}
    />
  );
};

type TTabsContentProps = ComponentProps<'div'> & { value: string };

export const TabsContent = ({ className, value, ...props }: TTabsContentProps) => {
  const { value: selected, baseId } = useTabsContext();
  return (
    <div
      aria-labelledby={getTabId(baseId, value)}
      className={className}
      hidden={selected !== value}
      id={getPanelId(baseId, value)}
      role="tabpanel"
      tabIndex={0}
      {...props}
    />
  );
};
