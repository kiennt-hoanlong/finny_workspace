import { useState } from 'react';

import { Calendar } from '../../components';
import { DemoLog, useDemoLog } from './demo-log';
import styles from './sections.module.css';

/** Figma "Calendar" on its own: a free one, and one limited to 05–25/12/2026. */
export const CalendarDemo = () => {
  const [value, setValue] = useState<string | null>('2026-12-15');
  const [limited, setLimited] = useState<string | null>('2026-12-10');
  const [entry, log] = useDemoLog();
  return (
    <div aria-label="Calendar demo" className={styles.demoGrid} role="group">
      <div className={styles.demoRow}>
        <Calendar
          className={styles.demoCalendar}
          value={value}
          onValueChange={(day) => {
            setValue(day);
            log(day);
          }}
        />
        <Calendar
          className={styles.demoCalendar}
          max="2026-12-25"
          min="2026-12-05"
          value={limited}
          onValueChange={(day) => {
            setLimited(day);
            log(`${day} (05–25/12)`);
          }}
        />
      </div>
      <DemoLog entry={entry} />
    </div>
  );
};
