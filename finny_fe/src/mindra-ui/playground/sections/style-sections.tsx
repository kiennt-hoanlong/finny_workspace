import { Section } from './section';
import styles from './sections.module.css';

import type { IPlaygroundStyle } from '../playground-view';

const SAMPLE_TEXT = 'Sổ cái tháng 12 — Tổng cộng 1.250.000 ₫';

export const TypographySection = ({ textStyles }: { textStyles: IPlaygroundStyle[] }) => (
  <Section title="Typography">
    <ul className={styles.typographyList}>
      {textStyles.map((style) => (
        <li key={style.name} className={styles.typographyItem}>
          <code className="mindra-text-xs-medium">.{style.className}</code>
          <p className={style.className}>{SAMPLE_TEXT}</p>
        </li>
      ))}
    </ul>
  </Section>
);

export const ShadowSection = ({ shadows }: { shadows: IPlaygroundStyle[] }) => (
  <Section title="Shadows">
    <ul className={styles.shadowList}>
      {shadows.map((shadow) => (
        <li key={shadow.name} className={styles.shadowItem}>
          <span className={styles.shadowCard} style={{ boxShadow: `var(${shadow.className})` }} />
          <code className="mindra-text-xs-medium">{shadow.name}</code>
        </li>
      ))}
    </ul>
  </Section>
);
