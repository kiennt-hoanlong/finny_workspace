import { useState } from 'react';

import styles from './sections.module.css';

/** Last callback a demo received, shown under it so a tester can see what ran. */
export const useDemoLog = () => {
  const [entry, setEntry] = useState('');
  return [entry, setEntry] as const;
};

export const DemoLog = ({ entry }: { entry: string }) => (
  <p className={styles.demoLog} role="status">
    Log: {entry || '—'}
  </p>
);
