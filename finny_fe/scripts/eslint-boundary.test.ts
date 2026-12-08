// @vitest-environment node
import path from 'node:path';

import { ESLint } from 'eslint';

const BOUNDARY_RULES = new Set(['no-restricted-imports', 'import-x/no-restricted-paths']);

const eslint = new ESLint({
  cwd: path.resolve(import.meta.dirname, '..'),
  // Only the boundary rules: the fixtures are not on disk, so type-aware rules cannot run.
  ruleFilter: ({ ruleId }) => BOUNDARY_RULES.has(ruleId),
  overrideConfig: { languageOptions: { parserOptions: { projectService: false } } },
});

/** Boundary rule ids reported for `code` linted as if it lived at `filePath`. */
const getBoundaryErrors = async (filePath: string, code: string): Promise<string[]> => {
  const [result] = await eslint.lintText(`${code}\n`, { filePath });
  return (result?.messages ?? [])
    .filter((message) => message.ruleId !== null && BOUNDARY_RULES.has(message.ruleId))
    .map((message) => message.ruleId ?? '');
};

describe('mindra-ui import boundary', () => {
  describe('inside src/mindra-ui', () => {
    it.each([
      ['an app alias', 'src/mindra-ui/tmp.ts', "import { cn } from '@/lib/utils';"],
      ['a package other than react', 'src/mindra-ui/tmp.ts', "import { create } from 'zustand';"],
      [
        'a relative path leaving the library',
        'src/mindra-ui/icons/tmp.ts',
        "import { cn } from '../../lib/utils';",
      ],
      ['its own public alias', 'src/mindra-ui/tmp.ts', "import { PlusIcon } from '@mindra-ui';"],
      [
        'an app alias in a test',
        'src/mindra-ui/icons/tmp.test.tsx',
        "import { cn } from '@/lib/utils';",
      ],
    ])('rejects %s', async (_case, filePath, code) => {
      expect(await getBoundaryErrors(filePath, code)).not.toEqual([]);
    });

    it.each([
      ['react', 'src/mindra-ui/tmp.tsx', "import { useState } from 'react';"],
      ['react-dom subpaths', 'src/mindra-ui/tmp.tsx', "import { createPortal } from 'react-dom';"],
      ['its own files', 'src/mindra-ui/icons/tmp.ts', "import { Icon } from './icon';"],
      ['the barrel of its own folder', 'src/mindra-ui/icons/tmp.ts', "import { Icon } from '.';"],
      [
        'test tooling in tests',
        'src/mindra-ui/icons/tmp.test.tsx',
        "import { render } from '@testing-library/react';",
      ],
      [
        'node built-ins in scripts',
        'src/mindra-ui/scripts/tmp.ts',
        "import { readFileSync } from 'node:fs';",
      ],
      [
        'fonts in the playground',
        'src/mindra-ui/playground/main.tsx',
        "import '@fontsource-variable/inter';",
      ],
      [
        'vite in the playground config',
        'src/mindra-ui/playground/vite.config.ts',
        "import { defineConfig } from 'vite';",
      ],
    ])('allows %s', async (_case, filePath, code) => {
      expect(await getBoundaryErrors(filePath, code)).toEqual([]);
    });
  });

  describe('in the app', () => {
    it.each([
      ['a deep import through the alias', "import { PlusIcon } from '@mindra-ui/icons/plus-icon';"],
      ['the library through the app alias', "import { PlusIcon } from '@/mindra-ui';"],
      ['a relative deep import', "import { PlusIcon } from '../mindra-ui/icons/plus-icon';"],
      ['a relative import of the entry', "import { PlusIcon } from '../mindra-ui';"],
    ])('rejects %s', async (_case, code) => {
      expect(await getBoundaryErrors('src/pages/tmp.ts', code)).not.toEqual([]);
    });

    it.each([
      ['the public entry', "import { PlusIcon } from '@mindra-ui';"],
      ['the stylesheet entry', "import '@mindra-ui/styles/index.css';"],
    ])('allows %s', async (_case, code) => {
      expect(await getBoundaryErrors('src/pages/tmp.ts', code)).toEqual([]);
    });
  });
});
