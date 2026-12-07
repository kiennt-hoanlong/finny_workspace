// @vitest-environment node
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const srcDir = path.join(root, 'src');
const libraryDir = path.join(srcDir, 'mindra-ui');

const listFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? listFiles(full) : [full];
  });

const appCssFiles = listFiles(srcDir).filter(
  (file) => file.endsWith('.css') && !file.startsWith(libraryDir),
);

const readPackage = (): { dependencies: Record<string, string> } => {
  const parsed: unknown = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
  if (typeof parsed !== 'object' || parsed === null || !('dependencies' in parsed)) {
    throw new Error('package.json has no dependencies');
  }
  const { dependencies } = parsed;
  if (typeof dependencies !== 'object' || dependencies === null) {
    throw new Error('package.json dependencies is not an object');
  }
  return { dependencies: Object.fromEntries(Object.entries(dependencies)) };
};

/** A hex color or a color function in the value of a declaration. `color-mix()` of tokens is fine. */
const COLOR_LITERAL = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(/i;

describe('app styles use mindra-ui', () => {
  it('only reads --mindra-* tokens or variables declared in the same file', () => {
    const foreign = appCssFiles.flatMap((file) => {
      const css = readFileSync(file, 'utf8');
      const local = new Set([...css.matchAll(/(--[\w-]+)\s*:/g)].map(([, name]) => name));
      return [...css.matchAll(/var\((--[\w-]+)/g)]
        .map(([, name = '']) => name)
        .filter((name) => !name.startsWith('--mindra-') && !local.has(name))
        .map((name) => `${path.relative(root, file)}: ${name}`);
    });
    expect(foreign).toEqual([]);
  });

  it('declares no global design tokens outside the library', () => {
    const globalTokens = appCssFiles.filter((file) =>
      /:root\s*\{/.test(readFileSync(file, 'utf8')),
    );
    expect(globalTokens.map((file) => path.relative(root, file))).toEqual([]);
  });

  it('writes no color by hand: a color is always a --mindra-* token', () => {
    const colors = appCssFiles.flatMap((file) => {
      const css = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
      return [...css.matchAll(/:\s*([^;{}]+)[;}]/g)]
        .map(([, value = '']) => value.trim())
        .filter((value) => COLOR_LITERAL.test(value))
        .map((value) => `${path.relative(root, file)}: ${value}`);
    });
    expect(colors).toEqual([]);
  });

  it('loads Inter and Roboto Mono instead of Geist', () => {
    const fonts = Object.keys(readPackage().dependencies).filter((name) =>
      name.startsWith('@fontsource'),
    );
    expect(fonts.sort()).toEqual([
      '@fontsource-variable/inter',
      '@fontsource-variable/roboto-mono',
    ]);
  });

  it('builds the UI only from mindra-ui: the old src/components/ui primitives are gone', () => {
    const sources = listFiles(srcDir).filter((file) => /\.tsx?$/.test(file));
    const oldImports = sources
      .filter((file) => readFileSync(file, 'utf8').includes("from '@/components/ui'"))
      .map((file) => path.relative(root, file));
    expect({
      oldImports,
      oldFolder: existsSync(path.join(srcDir, 'components', 'ui')),
    }).toEqual({ oldImports: [], oldFolder: false });
  });

  it('imports the mindra-ui stylesheet from the app entry', () => {
    expect(readFileSync(path.join(srcDir, 'main.tsx'), 'utf8')).toContain(
      "import '@mindra-ui/styles/index.css';",
    );
  });
});
