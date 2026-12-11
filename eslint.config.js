// Linter d'Elec learning (ESLint 9, configuration « à plat »). npm run lint
import js from '@eslint/js';
import globals from 'globals';

export default [
  // .claude/ponytail/ : code tiers copié tel quel (CommonJS, voir .claude/OUTILS-TIERS.md) ; graphify-out/ : généré.
  { ignores: ['node_modules/**', 'docs/**', '.claude/ponytail/**', 'graphify-out/**'] },
  js.configs.recommended,
  { rules: { 'no-irregular-whitespace': ['error', { skipRegExps: true, skipStrings: true, skipTemplates: true }] } },
  {
    files: ['js/**/*.js'],
    languageOptions: { ecmaVersion: 2024, sourceType: 'module', globals: { ...globals.browser } },
    rules: {
      'no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', destructuredArrayIgnorePattern: '^_', caughtErrors: 'none' }],
      'no-empty': ['error', { allowEmptyCatch: true }],
      eqeqeq: ['error', 'smart'],
      'prefer-const': 'error',
      'no-var': 'error'
    }
  },
  {
    files: ['sw.js'],
    languageOptions: { ecmaVersion: 2024, sourceType: 'script', globals: { ...globals.serviceworker } }
  },
  {
    files: ['tests/**/*.mjs', 'outils/**/*.mjs', '.claude/**/*.mjs', 'eslint.config.js'],
    languageOptions: { ecmaVersion: 2024, sourceType: 'module', globals: { ...globals.node, ...globals.browser } },
    rules: { 'no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', destructuredArrayIgnorePattern: '^_', caughtErrors: 'none' }], 'no-empty': ['error', { allowEmptyCatch: true }] }
  }
];
