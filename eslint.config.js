import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';

export default tseslint.config(
  // 忽略构建产物与依赖
  { ignores: ['dist/', 'node_modules/', 'screenshots/'] },

  // 全部源码 + 测试
  {
    files: ['src/**/*.{ts,tsx}'],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    plugins: {
      'react-hooks': reactHooks,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      // mermaid 的错误对象没有类型可标注，catch (e: any) 是务实选择
      '@typescript-eslint/no-explicit-any': 'off',
      // 前端 DOM 事件回调确实经常不用返回值
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none' },
      ],
    },
  }
);
