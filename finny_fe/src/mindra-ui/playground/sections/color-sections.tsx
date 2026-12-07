import { Section } from './section';
import styles from './sections.module.css';

import type { IPrimitiveGroup, ISemanticColor } from '../playground-view';

const Swatch = ({ cssVar, label }: { cssVar: string; label: string }) => (
  <span
    aria-label={label}
    className={styles.swatch}
    role="img"
    style={{ background: `var(${cssVar})` }}
  />
);

export const PrimitivesSection = ({ groups }: { groups: IPrimitiveGroup[] }) => (
  <Section title="Primitives">
    {groups.map((group) => (
      <div key={group.name}>
        <h3 className="mindra-text-sm-semibold">{group.name}</h3>
        <ul className={styles.swatchGrid}>
          {group.tokens.map((token) => (
            <li key={token.name} className={styles.swatchItem}>
              <Swatch cssVar={token.cssVar} label={token.name} />
              <code className="mindra-text-xs-medium">{token.name}</code>
              <code className="mindra-text-xs-regular">{token.value}</code>
            </li>
          ))}
        </ul>
      </div>
    ))}
  </Section>
);

/** Light and Dark side by side: each swatch sits in its own data-theme scope. */
export const SemanticSection = ({ colors }: { colors: ISemanticColor[] }) => (
  <Section title="Semantic colors">
    <ul className={styles.semanticList}>
      {colors.map((color) => (
        <li key={color.name} aria-label={color.name} className={styles.semanticRow}>
          <code className="mindra-text-sm-medium">{color.name}</code>
          <div className={styles.themeCell} data-theme="light">
            <Swatch cssVar={color.cssVar} label={`${color.name} light`} />
            <code className="mindra-text-xs-regular">{color.light}</code>
          </div>
          <div className={styles.themeCell} data-theme="dark">
            <Swatch cssVar={color.cssVar} label={`${color.name} dark`} />
            <code className="mindra-text-xs-regular">{color.dark}</code>
          </div>
        </li>
      ))}
    </ul>
  </Section>
);
