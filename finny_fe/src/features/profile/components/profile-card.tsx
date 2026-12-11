import { useId } from 'react';

import { Card, cn } from '@mindra-ui';

import styles from './profile.module.css';

import type { ReactNode } from 'react';

interface IProfileCardProps {
  title: string;
  children: ReactNode;
}

/** One block of the profile page: a titled card (Figma 673:109233). */
export const ProfileCard = ({ title, children }: IProfileCardProps) => {
  const titleId = useId();

  return (
    <Card aria-labelledby={titleId} className={styles.card} role="region">
      <div className={styles.cardHeader}>
        <h2 className={cn(styles.cardTitle, 'mindra-text-base-semibold')} id={titleId}>
          {title}
        </h2>
      </div>
      {children}
    </Card>
  );
};
