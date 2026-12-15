import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist/**'] },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/explicit-function-return-type': 'error',
      // TEMPORARY: stub parameters are unused until implemented. Delete this line when done.
      '@typescript-eslint/no-unused-vars': 'off',
    },
  },
);
