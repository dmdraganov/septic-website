// @vitest-environment jsdom

import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { HistoryFeed } from './HistoryFeed';

test('filters the full history before applying the preview limit', () => {
  render(
    <HistoryFeed
      entries={['status', 'assign', 'note', 'note', 'note', 'contact'].map(
        (kind, index) => ({
          id: String(index),
          kind,
          content: `${kind}-${index}`,
        })
      )}
    />
  );
  expect(screen.getByText('Предыдущие события (1)')).toBeTruthy();
  fireEvent.click(screen.getByText('Контакты'));
  expect(screen.getByText('contact-5')).toBeTruthy();
  expect(screen.queryByText('status-0')).toBeNull();
  expect(screen.queryByText('Предыдущие события (1)')).toBeNull();
  fireEvent.click(screen.getByText('События'));
  expect(screen.getByText('status-0')).toBeTruthy();
  expect(screen.getByText('assign-1')).toBeTruthy();
  expect(screen.queryByText('note-2')).toBeNull();
});
