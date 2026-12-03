// ESLint flat config. Run through `npm run lint` (scripts/lint.mjs), which fails only on NEW problems compared with
// scripts/lint-baseline.json, so code moved from v1 can be cleaned up gradually while new code must be clean.
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';

const boundaries = (patterns) => ['error', { patterns }];

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/node_modules/**',
      'apps/web/public/**',
      'docs/**',
      'tests/legacy/**',
      'scripts/migrate-from-v1/**',
      'scripts/split-legacy-server/**',
      '**/*.d.ts',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: {
        window: 'readonly', document: 'readonly', localStorage: 'readonly', sessionStorage: 'readonly',
        navigator: 'readonly', fetch: 'readonly', console: 'readonly', process: 'readonly', setTimeout: 'readonly',
        clearTimeout: 'readonly', setInterval: 'readonly', clearInterval: 'readonly', URL: 'readonly',
        AbortController: 'readonly', Buffer: 'readonly', __dirname: 'readonly', globalThis: 'readonly',
      },
    },
    rules: {
      // Correctness rules stay on; these are noise for code moved from v1 and are not enforced
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none' }],
      '@typescript-eslint/no-require-imports': 'off',
      '@typescript-eslint/no-empty-object-type': 'off',
      'no-empty': ['warn', { allowEmptyCatch: true }],
      'no-undef': 'off', // TypeScript checks this
      'prefer-const': 'warn',
    },
  },
  {
    files: ['apps/web/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
      // Module boundaries: the browser app never imports server code
      'no-restricted-imports': boundaries([
        { group: ['**/apps/api/**', '@directstay/api', '@directstay/api/*'], message: 'apps/web must not import server code; use packages/shared or an API call.' },
      ]),
    },
  },
  {
    files: ['apps/api/**/*.ts'],
    rules: {
      'no-restricted-imports': boundaries([
        { group: ['**/apps/web/**', '@directstay/web', '@directstay/web/*', 'react', 'react-dom'], message: 'apps/api must not import browser code.' },
      ]),
    },
  },
  {
    files: ['packages/shared/**/*.ts'],
    rules: {
      'no-restricted-imports': boundaries([
        { group: ['**/apps/**', '@directstay/api', '@directstay/web', 'express', 'mongodb', 'react', 'react-dom'], message: 'packages/shared holds pure, framework-free code only.' },
      ]),
    },
  },
  {
    // New platform code: stricter (no unused code, no floating promises would need type info, so keep it cheap)
    files: [
      'apps/api/src/platform/**/*.ts',
      'apps/api/src/db/{collections,indexes,repository,stateStore,transaction}*.ts',
      'apps/api/src/migrations/**/*.ts',
      'apps/web/src/data/{apiClient,queryClient,queryKeys,liveSync}.ts',
      'apps/web/src/data/queries/**/*.ts',
      'apps/web/src/shared/ui/kit/**/*.tsx',
    ],
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none' }],
      'prefer-const': 'error',
    },
  }
);
