import eslint from '@eslint/js';
import tseslint from 'typescript-eslint';
import angular from 'angular-eslint';

const tsConfigs = [...tseslint.configs.recommended, ...angular.configs.tsRecommended].map(
  (config) => ({
    ...config,
    files: ['**/*.ts'],
  }),
);

const templateConfigs = angular.configs.templateRecommended.map((config) => ({
  ...config,
  files: ['**/*.html'],
}));

export default tseslint.config(
  {
    ignores: [
      'dist/**',
      'node_modules/**',
      'coverage/**',
      '.angular/**',
      'reference/**',
      'archive/**',
    ],
  },
  { ...eslint.configs.recommended, files: ['**/*.ts'] },
  ...tsConfigs,
  ...templateConfigs,
  {
    files: ['**/*.ts'],
    processor: angular.createProcessor(),
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-empty-function': 'off',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  {
    files: ['**/*.html'],
    rules: {
      '@angular-eslint/template/click-events-have-key-events': 'off',
      '@angular-eslint/template/interactive-supports-focus': 'off',
    },
  },
);
