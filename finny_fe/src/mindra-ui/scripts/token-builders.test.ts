import { readFileSync } from 'node:fs';
import path from 'node:path';

import { readFigmaJson, UI_ROOT } from './snapshot-files.ts';
import { buildTokenFiles, parseFigmaSnapshot } from './token-builders.ts';

const snapshot = parseFigmaSnapshot(readFigmaJson('variables.json'), readFigmaJson('styles.json'));
const files = buildTokenFiles(snapshot);

const getFile = (name: string): string => {
  const content = files[name];
  if (content === undefined) throw new Error(`Missing generated file ${name}`);
  return content;
};

/** Declarations `--mindra-x: value;` inside the first block whose selector starts with `selector`. */
const getBlockDeclarations = (css: string, selector: string): Map<string, string> => {
  const start = css.indexOf(selector);
  const open = css.indexOf('{', start);
  const close = css.indexOf('}', open);
  const body = css.slice(open + 1, close);
  return new Map(
    [...body.matchAll(/(--mindra-[\w-]+):\s*([^;]+);/g)].map(([, name = '', value = '']) => [
      name,
      value.trim(),
    ]),
  );
};

describe('token CSS generated from the Figma snapshot', () => {
  it('declares every variable of each collection', () => {
    expect({
      primitives: getBlockDeclarations(getFile('tokens/primitives.css'), ':root').size,
      color: getBlockDeclarations(getFile('tokens/color.css'), ':root').size,
      dimension: [...getBlockDeclarations(getFile('tokens/dimension.css'), ':root').keys()].filter(
        (name) => !name.startsWith('--mindra-shadow-'),
      ).length,
      layout: getBlockDeclarations(getFile('tokens/layout.css'), ':root').size,
      component: getBlockDeclarations(getFile('tokens/component.css'), ':root').size,
    }).toEqual({ primitives: 82, color: 42, dimension: 42, layout: 13, component: 49 });
  });

  it('names variables with the --mindra- prefix and the Figma path', () => {
    const primitives = getBlockDeclarations(getFile('tokens/primitives.css'), ':root');
    const dimension = getBlockDeclarations(getFile('tokens/dimension.css'), ':root');
    const component = getBlockDeclarations(getFile('tokens/component.css'), ':root');
    expect([
      primitives.get('--mindra-color-brand-700'),
      dimension.get('--mindra-space-1-5'),
      component.get('--mindra-button-height-md'),
    ]).toEqual(['#0f6396', '0.375rem', '2rem']);
  });

  it('converts dimensions to rem, keeps border widths in px and weights unitless', () => {
    const dimension = getBlockDeclarations(getFile('tokens/dimension.css'), ':root');
    expect({
      space0: dimension.get('--mindra-space-0'),
      space4: dimension.get('--mindra-space-4'),
      radiusFull: dimension.get('--mindra-radius-full'),
      border: dimension.get('--mindra-border-width-1-5'),
      weight: dimension.get('--mindra-font-weight-semibold'),
      fontSize: dimension.get('--mindra-font-size-sm'),
      mono: dimension.get('--mindra-font-family-mono'),
    }).toEqual({
      space0: '0',
      space4: '1rem',
      radiusFull: '9999px',
      border: '1.5px',
      weight: '600',
      fontSize: '0.8125rem',
      mono: "'Roboto Mono Variable', 'Roboto Mono', ui-monospace, monospace",
    });
  });

  it('points semantic colors at primitives instead of copying the hex value', () => {
    const light = getBlockDeclarations(getFile('tokens/color.css'), ':root');
    expect([light.get('--mindra-primary'), light.get('--mindra-border')]).toEqual([
      'var(--mindra-color-brand-700)',
      'var(--mindra-color-neutral-200)',
    ]);
  });

  it('resolves component aliases and shadow names to variables', () => {
    const component = getBlockDeclarations(getFile('tokens/component.css'), ':root');
    expect([
      component.get('--mindra-button-radius'),
      component.get('--mindra-dialog-shadow'),
      component.get('--mindra-button-border-width'),
    ]).toEqual(['var(--mindra-radius-md)', 'var(--mindra-shadow-lg)', '1px']);
  });

  it('keeps every variable name unique across collections', () => {
    const names = snapshot.collections.flatMap((collection) =>
      collection.variables.map((variable) => variable.name),
    );
    expect(new Set(names).size).toBe(names.length);
  });

  it('switches semantic colors to the Dark mode under data-theme="dark"', () => {
    const dark = getBlockDeclarations(getFile('tokens/color.css'), "[data-theme='dark']");
    expect({
      count: dark.size,
      primary: dark.get('--mindra-primary'),
      border: dark.get('--mindra-border'),
    }).toEqual({
      count: 42,
      primary: 'var(--mindra-color-brand-400)',
      border: 'var(--mindra-color-white-a10)',
    });
  });

  it('maps warning-strong to amber/700 in Light and amber/400 in Dark', () => {
    const css = getFile('tokens/color.css');
    expect([
      getBlockDeclarations(css, ':root').get('--mindra-warning-strong'),
      getBlockDeclarations(css, "[data-theme='dark']").get('--mindra-warning-strong'),
    ]).toEqual(['var(--mindra-color-amber-700)', 'var(--mindra-color-amber-400)']);
  });

  it('follows prefers-color-scheme: dark unless data-theme="light" is set', () => {
    const osDark = getBlockDeclarations(
      getFile('tokens/color.css'),
      "@media (prefers-color-scheme: dark) {\n  :root:not([data-theme='light'])",
    );
    expect([osDark.size, osDark.get('--mindra-background')]).toEqual([
      42,
      'var(--mindra-color-neutral-950)',
    ]);
  });

  it('overrides layout variables at the 768px and 1280px breakpoints', () => {
    const css = getFile('tokens/layout.css');
    const read = (selector: string) => {
      const block = getBlockDeclarations(css, selector);
      return [block.get('--mindra-container-padding'), block.get('--mindra-grid-columns')];
    };
    expect({
      mobile: read(':root'),
      tablet: read('@media (min-width: 768px)'),
      desktop: read('@media (min-width: 1280px)'),
    }).toEqual({ mobile: ['1rem', '4'], tablet: ['1.5rem', '8'], desktop: ['2rem', '12'] });
  });

  it('creates one class per text style bound to the Figma variables', () => {
    const css = getFile('typography.css');
    const classes = [...css.matchAll(/^\.(mindra-[\w-]+) \{/gm)].map(([, name]) => name);
    const h1 = css.slice(
      css.indexOf('.mindra-heading-h1 {'),
      css.indexOf('}', css.indexOf('.mindra-heading-h1 {')),
    );
    expect({
      count: classes.length,
      sample: classes.includes('mindra-text-sm-medium') && classes.includes('mindra-code-sm'),
      h1UsesLayoutSize: h1.includes('font-size: var(--mindra-heading-h1-size);'),
    }).toEqual({ count: 20, sample: true, h1UsesLayoutSize: true });
  });

  it('declares the five shadows from the effect styles', () => {
    const dimension = getBlockDeclarations(getFile('tokens/dimension.css'), ':root');
    const shadows = [...dimension.keys()].filter((name) => name.startsWith('--mindra-shadow-'));
    expect([shadows.length, dimension.get('--mindra-shadow-lg')]).toEqual([
      5,
      '0 10px 15px -3px #0000001a, 0 4px 6px -4px #0000001a',
    ]);
  });

  it('rejects a snapshot whose alias points at an unknown variable', () => {
    const broken = {
      collections: [
        {
          name: 'Primitives',
          modes: ['Value'],
          variables: [{ name: 'color/a', type: 'COLOR', values: { Value: { alias: 'color/x' } } }],
        },
      ],
    };
    expect(() => buildTokenFiles(parseFigmaSnapshot(broken, readFigmaJson('styles.json')))).toThrow(
      'aliases unknown "color/x"',
    );
  });

  it('rejects a text style bound to an unknown variable', () => {
    const styles = {
      textStyles: [
        {
          name: 'text/x',
          fontFamily: 'font/family/sans',
          fontSize: 'font/size/missing',
          lineHeight: 'font/line-height/sm',
          fontWeight: 'font/weight/regular',
        },
      ],
      effectStyles: [],
    };
    expect(() =>
      buildTokenFiles(parseFigmaSnapshot(readFigmaJson('variables.json'), styles)),
    ).toThrow('"text/x" is bound to unknown "font/size/missing"');
  });

  it('matches the CSS files committed in styles/', () => {
    const stale = Object.entries(files)
      .filter(([name, css]) => readFileSync(path.join(UI_ROOT, 'styles', name), 'utf8') !== css)
      .map(([name]) => name);
    expect(stale).toEqual([]);
  });
});
