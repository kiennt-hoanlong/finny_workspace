import { readFileSync } from 'node:fs';
import path from 'node:path';

const UI_ROOT = path.resolve(import.meta.dirname, '..');

/** Source of a library stylesheet, by path from `src/mindra-ui`, e.g. `components/button/button.module.css`. */
export const readCss = (file: string): string => readFileSync(path.join(UI_ROOT, file), 'utf8');

/**
 * Declarations of every rule whose selector list holds `selector` exactly, merged in source
 * order. Lets tests pin the Figma states a CSS module declares (jsdom computes no styles).
 * Rules inside at-rules (`@media`, `@supports`) count as top-level ones: keep selectors unique.
 */
export const getCssDeclarations = (css: string, selector: string): Record<string, string> =>
  [...css.replaceAll(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter(([, selectorList = '']) =>
      selectorList.split(',').some((item) => item.trim() === selector),
    )
    .flatMap(([, , body = '']) => body.split(';'))
    .map((declaration) => declaration.split(/:(.*)/s))
    .filter(([property = '', value]) => property.trim() !== '' && value !== undefined)
    .reduce<Record<string, string>>(
      (declarations, [property = '', value = '']) => ({
        ...declarations,
        [property.trim()]: value.trim().replaceAll(/\s+/g, ' '),
      }),
      {},
    );
