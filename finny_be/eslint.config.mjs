import eslint from '@eslint/js';
import globals from 'globals';
import { importX } from 'eslint-plugin-import-x';
import prettier from 'eslint-plugin-prettier/recommended';
import tseslint from 'typescript-eslint';

/** The conventions below are described in docs/conventions.md at the repository root. */
const SHARED_ENUM_MESSAGE =
  'Use the enum of @finny/shared (EUserRole, EPartnerKind, EPartnerStatus, ...): the frontend reads the same values.';
const sharedEnums = {
  name: '@prisma/client',
  importNames: [
    'Role',
    'CompanyStatus',
    'DepartmentStatus',
    'PartnerKind',
    'PartnerStatus',
    'PartnerCodeChangeStatus',
    'PartnerCodeChangeDecision',
    'PartnerMergeSuggestionStatus',
    'PartnerMergeSuggestionOrigin',
  ],
  message: SHARED_ENUM_MESSAGE,
};

const FOUNDATION_MESSAGE =
  'common/, config/, database/, redis/, mail/ and lark/ are used by the feature modules and must not import from modules/.';

export default tseslint.config(
  { ignores: ['dist', 'coverage', 'node_modules', 'eslint.config.mjs', '.claude'] },
  eslint.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  prettier,
  {
    plugins: { 'import-x': importX },
    languageOptions: {
      globals: { ...globals.node, ...globals.jest },
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/ban-ts-comment': 'error',
      'no-console': 'error',
      '@typescript-eslint/naming-convention': [
        'error',
        { selector: 'interface', format: ['PascalCase'], prefix: ['I'] },
        { selector: 'typeAlias', format: ['PascalCase'], prefix: ['T'] },
        { selector: 'enum', format: ['PascalCase'], prefix: ['E'] },
      ],
      // Node built-ins, then packages, then this project's files from the farthest to the nearest.
      'import-x/order': [
        'error',
        {
          groups: ['builtin', 'external', 'parent', 'sibling', 'index'],
          'newlines-between': 'never',
          alphabetize: { order: 'asc', caseInsensitive: true },
        },
      ],
      'no-restricted-imports': ['error', { paths: [sharedEnums] }],
    },
  },
  {
    // Tests are exempt: a spec of a shared decorator may use a module's DTO as its subject.
    files: [
      'src/common/**/*.ts',
      'src/config/**/*.ts',
      'src/database/**/*.ts',
      'src/redis/**/*.ts',
      'src/mail/**/*.ts',
      'src/lark/**/*.ts',
    ],
    ignores: ['**/*.spec.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [sharedEnums],
          patterns: [{ regex: '(?:^|/)modules/', message: FOUNDATION_MESSAGE }],
        },
      ],
    },
  },
);
