import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
import eslintPluginPrettierRecommended from 'eslint-plugin-prettier/recommended';

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores(['.next/**', 'out/**', 'build/**', 'next-env.d.ts']),
  eslintPluginPrettierRecommended,
  {
    files: ['src/app/**/page.tsx', 'src/app/not-found.tsx'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                '@/**/presentation/**/components/**',
                '@/**/presentation/**/hooks/**',
                '@/**/presentation/**/providers/**',
              ],
              message:
                'Pages compose widgets and layouts; keep UI parts and state inside presentation widgets.',
            },
          ],
        },
      ],
    },
  },
]);

export default eslintConfig;
