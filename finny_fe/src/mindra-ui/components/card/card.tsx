import { cn } from '../../utils';
import styles from './card.module.css';

import type { ComponentProps } from 'react';

type TDivProps = ComponentProps<'div'>;

/** Figma "Card": header (title, description, optional action) and content. */
export const Card = ({ className, ...props }: TDivProps) => (
  <div className={cn(styles.card, className)} {...props} />
);

export const CardHeader = ({ className, ...props }: TDivProps) => (
  <div className={cn(styles.header, className)} {...props} />
);

export const CardTitle = ({ className, ...props }: TDivProps) => (
  <div className={cn(styles.title, className)} {...props} />
);

export const CardDescription = ({ className, ...props }: TDivProps) => (
  <div className={cn(styles.description, className)} {...props} />
);

/** Sits at the top right of the header, next to the title. */
export const CardAction = ({ className, ...props }: TDivProps) => (
  <div className={cn(styles.action, className)} {...props} />
);

export const CardContent = ({ className, ...props }: TDivProps) => (
  <div className={cn(styles.content, className)} {...props} />
);
