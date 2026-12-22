// @vitest-environment jsdom

import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { RequestStatusFilters } from './RequestStatusFilters';

test('changing the status removes the closure reason from the form and clears it', () => {
  const { container } = render(
    <form>
      <RequestStatusFilters
        initialStatus="cancelled"
        initialReason="duplicate"
        statusOptions={[
          { value: 'closed', label: 'Закрытые' },
          { value: 'cancelled', label: 'Закрыта без результата' },
        ]}
      />
    </form>
  );
  const form = container.querySelector('form');
  if (!form) throw new Error('Expected the request filter form');

  const status = screen.getByLabelText('Статус');
  expect(new FormData(form).get('reason')).toBe('duplicate');

  fireEvent.change(status, { target: { value: 'closed' } });
  expect(screen.queryByLabelText('Причина закрытия')).toBeNull();
  expect(new FormData(form).has('reason')).toBe(false);

  fireEvent.change(status, { target: { value: 'cancelled' } });
  expect(screen.getByLabelText('Причина закрытия')).toBeTruthy();
  expect(new FormData(form).get('reason')).toBe('');
});
