import { readFileSync } from 'node:fs';
import path from 'node:path';

import { buildIconFiles, parseIconSnapshot, toIconComponentName } from './icon-builders.ts';
import { readFigmaJson, UI_ROOT } from './snapshot-files.ts';

const snapshot = parseIconSnapshot(readFigmaJson('icons.json'));
const files = buildIconFiles(snapshot);

describe('icon files generated from the Figma snapshot', () => {
  it('names components in PascalCase with an Icon suffix', () => {
    expect([toIconComponentName('chevron-down'), toIconComponentName('x')]).toEqual([
      'ChevronDownIcon',
      'XIcon',
    ]);
  });

  it('writes one file per icon plus the barrel', () => {
    const iconFiles = Object.keys(files).filter((name) => name.endsWith('-icon.tsx'));
    expect([iconFiles.length, files['index.ts']?.includes("export * from './plus-icon';")]).toEqual(
      [53, true],
    );
  });

  it('lists every icon with its name for the playground and tests', () => {
    const list = files['icon-list.ts'] ?? '';
    expect([
      (list.match(/\{ name: '\w+Icon', Component: \w+Icon \}/g) ?? []).length,
      list.includes("{ name: 'ChevronDownIcon', Component: ChevronDownIcon }"),
    ]).toEqual([53, true]);
  });

  it('keeps the stroke width of icons drawn with a 2px stroke', () => {
    expect([
      files['grid-icon.tsx']?.includes('strokeWidth={2}'),
      files['plus-icon.tsx']?.includes('strokeWidth'),
    ]).toEqual([true, false]);
  });

  it('matches the icon files committed in icons/', () => {
    const stale = Object.entries(files)
      .filter(([name, code]) => readFileSync(path.join(UI_ROOT, 'icons', name), 'utf8') !== code)
      .map(([name]) => name);
    expect(stale).toEqual([]);
  });
});
