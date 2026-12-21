import { AlertTriangleIcon, CheckCircleIcon, InfoIcon } from '../../icons';
import { cn } from '../../utils';
import styles from './callout.module.css';

import type { ComponentProps, ReactNode } from 'react';

import type { TIconProps } from '../../icons';

/** Tones of the Figma "Callout" component set. */
export const CALLOUT_TONES = ['info', 'success', 'warning', 'destructive'] as const;
export type TCalloutTone = (typeof CALLOUT_TONES)[number];

const TONE_ICONS: Record<TCalloutTone, (props: TIconProps) => ReactNode> = {
  info: InfoIcon,
  success: CheckCircleIcon,
  warning: AlertTriangleIcon,
  destructive: AlertTriangleIcon,
};

type TCalloutProps = Omit<ComponentProps<'div'>, 'title'> & {
  tone: TCalloutTone;
  title: ReactNode;
  /** Optional description under the title: a sentence, or a list of what is wrong. */
  children?: ReactNode;
};

/**
 * Note inside a page: Info (rule explained), Success (result), Warning (does not block),
 * Destructive (blocking error, announced as an alert).
 */
export const Callout = ({ tone, title, children, className, ...props }: TCalloutProps) => {
  const ToneIcon = TONE_ICONS[tone];
  return (
    <div
      className={cn(styles.callout, styles[tone], className)}
      role={tone === 'destructive' ? 'alert' : 'status'}
      {...props}
    >
      <ToneIcon className={styles.icon} />
      <div className={styles.text}>
        <p className={styles.title}>{title}</p>
        {children ? <div className={styles.description}>{children}</div> : null}
      </div>
    </div>
  );
};
