import { useId } from 'react';

import styles from './sections.module.css';

import type { ReactNode } from 'react';

interface ISectionProps {
  title: string;
  children: ReactNode;
}

/** A labelled region of the playground; screen readers and tests find it by its title. */
export const Section = ({ title, children }: ISectionProps) => {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className={styles.section}>
      <h2 className="mindra-heading-h3" id={headingId}>
        {title}
      </h2>
      {children}
    </section>
  );
};
