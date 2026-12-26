import next from 'eslint-config-next/core-web-vitals';
import typescript from 'eslint-config-next/typescript';

const config = [
  { ignores: ['.next/**', 'node_modules/**', 'data/**', 'next-env.d.ts', 'test-results/**', 'playwright-report/**'] },
  ...next,
  ...typescript,
  {
    files: ['lib/engine/**/*.js', 'lib/ui/**/*.js', 'tests/**/*.js', 'tests/**/*.mjs'],
    rules: {
      '@typescript-eslint/no-unused-expressions': 'off',
      '@typescript-eslint/no-this-alias': 'off',
      'no-dupe-class-members': 'error',
      'no-dupe-keys': 'error',
      'no-const-assign': 'error',
      'no-unreachable': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { args: 'none', caughtErrors: 'none' }],
      'import/no-anonymous-default-export': 'off'
    }
  },
  {
    // The engine has no page code and no React. The server and the tests use it too.
    files: ['lib/engine/**/*.js'],
    rules: {
      'react-hooks/rules-of-hooks': 'off',
      'no-restricted-globals': ['error', 'window', 'document', 'localStorage', 'navigator', 'location']
    }
  }
];

export default config;
