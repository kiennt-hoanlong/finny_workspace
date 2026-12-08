import { Section } from './section';
import styles from './sections.module.css';

import type { CSSProperties } from 'react';

import type { IPlaygroundToken } from '../playground-view';

interface IScaleListProps {
  tokens: IPlaygroundToken[];
  /** Style of the sample box for one token. */
  getSampleStyle: (cssVar: string) => CSSProperties;
}

const ScaleList = ({ tokens, getSampleStyle }: IScaleListProps) => (
  <ul className={styles.scaleList}>
    {tokens.map((token) => (
      <li key={token.name} className={styles.scaleItem}>
        <span className={styles.scaleSample} style={getSampleStyle(token.cssVar)} />
        <code className="mindra-text-xs-medium">{token.name}</code>
        <code className="mindra-text-xs-regular">{token.value}</code>
      </li>
    ))}
  </ul>
);

export const SpacingSection = ({ tokens }: { tokens: IPlaygroundToken[] }) => (
  <Section title="Spacing">
    <ScaleList getSampleStyle={(cssVar) => ({ width: `var(${cssVar})` })} tokens={tokens} />
  </Section>
);

export const RadiusSection = ({ tokens }: { tokens: IPlaygroundToken[] }) => (
  <Section title="Radius">
    <ScaleList getSampleStyle={(cssVar) => ({ borderRadius: `var(${cssVar})` })} tokens={tokens} />
  </Section>
);

export const BorderWidthSection = ({ tokens }: { tokens: IPlaygroundToken[] }) => (
  <Section title="Border width">
    <ScaleList getSampleStyle={(cssVar) => ({ borderWidth: `var(${cssVar})` })} tokens={tokens} />
  </Section>
);
