/**
 * Regenerates icons/<name>-icon.tsx and icons/index.ts from figma/icons.json.
 * Run: npm run ui:icons (node strips the types itself, no build step).
 */
import { writeFileSync } from 'node:fs';
import path from 'node:path';

import { buildIconFiles, parseIconSnapshot } from './icon-builders.ts';
import { readFigmaJson, UI_ROOT } from './snapshot-files.ts';

const files = buildIconFiles(parseIconSnapshot(readFigmaJson('icons.json')));

Object.entries(files).forEach(([name, code]) => {
  writeFileSync(path.join(UI_ROOT, 'icons', name), code);
});

process.stdout.write(`Wrote ${Object.keys(files).length} icon files to ${UI_ROOT}/icons\n`);
