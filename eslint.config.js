import tseslint from 'typescript-eslint'
export default [
  {
    ignores: ['dist/**', 'output/**', 'coverage/**', 'test-results/**', 'playwright-report/**', 'graphify-out/**'],
  },
  ...tseslint.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      'no-debugger': 'error',
      'no-constant-condition': 'error',
      'no-eval': 'error',
    },
  },
]
