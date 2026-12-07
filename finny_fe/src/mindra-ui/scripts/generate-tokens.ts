/**
 * Regenerates styles/tokens/*.css and styles/typography.css from the Figma snapshot.
 * Run: npm run ui:tokens (node strips the types itself, no build step).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { readFigmaJson, UI_ROOT } from './snapshot-files.ts';
import { buildTokenFiles, parseFigmaSnapshot } from './token-builders.ts';

const files = buildTokenFiles(
  parseFigmaSnapshot(readFigmaJson('variables.json'), readFigmaJson('styles.json')),
);

Object.entries(files).forEach(([name, css]) => {
  const target = path.join(UI_ROOT, 'styles', name);
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, css);
});

process.stdout.write(`Wrote ${Object.keys(files).length} token files to ${UI_ROOT}/styles\n`);
