import { getPlaygroundView } from './playground-view';
import styles from './playground.module.css';
import {
  BlocksSection,
  BorderWidthSection,
  ComponentsSection,
  IconSection,
  PrimitivesSection,
  RadiusSection,
  SemanticSection,
  ShadowSection,
  SpacingSection,
  ThemeToggle,
  TypographySection,
} from './sections';

const view = getPlaygroundView();

/** Dev-only page listing every mindra-ui token and icon. Run with `npm run ui:dev`. */
export const Playground = () => (
  <div className={styles.page}>
    <header className={styles.header}>
      <h1 className="mindra-heading-h2">mindra-ui playground</h1>
      <ThemeToggle />
    </header>
    <main className={styles.main}>
      <BlocksSection />
      <ComponentsSection />
      <PrimitivesSection groups={view.primitiveGroups} />
      <SemanticSection colors={view.semanticColors} />
      <SpacingSection tokens={view.spacing} />
      <RadiusSection tokens={view.radius} />
      <BorderWidthSection tokens={view.borderWidth} />
      <TypographySection textStyles={view.textStyles} />
      <ShadowSection shadows={view.shadows} />
      <IconSection />
    </main>
  </div>
);
