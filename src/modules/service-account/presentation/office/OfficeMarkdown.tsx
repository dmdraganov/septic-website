'use client';

import dynamic from 'next/dynamic';
import type { ComponentProps } from 'react';
import type { MarkdownInput } from './MarkdownInput';

export const OfficeMarkdown = dynamic<ComponentProps<typeof MarkdownInput>>(
  () => import('./MarkdownInput').then(({ MarkdownInput }) => MarkdownInput),
  { ssr: false, loading: () => <p role="status">Загружаем редактор…</p> }
);
