import js from '@eslint/js';
import globals from 'globals';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

/**
 * ESLint minimal du frontend : TypeScript, règles des hooks React et
 * accessibilité JSX. Les fichiers de configuration et de build sont ignorés.
 */
export default tseslint.config(
  {
    ignores: [
      'dist/**',
      'coverage/**',
      'storybook-static/**',
      'node_modules/**',
      'public/mockServiceWorker.js',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx,js,mjs}'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: {
        ...globals.browser,
        ...globals.es2022,
        ...globals.node,
      },
    },
    plugins: {
      'react-hooks': reactHooks,
      'jsx-a11y': jsxA11y,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      ...jsxA11y.configs.recommended.rules,
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/no-explicit-any': 'error',
      'no-unused-vars': 'off',
      'no-undef': 'off',
      // Les stories et tests utilisent des expressions JSX dans des tableaux.
      'react/jsx-key': 'off',
    },
  },
  {
    // Stories : les `render` ne sont pas des composants (hooks autorisés) et
    // la prop métier `role` (rôle applicatif) entre en collision avec l'attribut ARIA.
    files: ['**/*.stories.tsx', '.storybook/**/*.tsx'],
    rules: {
      'react-hooks/rules-of-hooks': 'off',
      'jsx-a11y/aria-role': 'off',
      'jsx-a11y/no-autofocus': 'off',
    },
  },
  {
    files: ['**/*.test.{ts,tsx}', 'src/test/**'],
    rules: {
      'jsx-a11y/no-autofocus': 'off',
      'jsx-a11y/aria-role': 'off',
      '@typescript-eslint/no-non-null-assertion': 'off',
    },
  },
);
