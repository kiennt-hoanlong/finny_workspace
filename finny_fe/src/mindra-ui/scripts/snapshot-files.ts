/** File access to the Figma snapshot, shared by the generators and their tests. */
import { readFileSync } from 'node:fs';
import path from 'node:path';

/** Absolute path of the mindra-ui folder. */
export const UI_ROOT = path.resolve(import.meta.dirname, '..');

/** Parsed content of `figma/<file>`, still untrusted: pass it to a parse* function. */
export const readFigmaJson = (file: string): unknown =>
  JSON.parse(readFileSync(path.join(UI_ROOT, 'figma', file), 'utf8'));
