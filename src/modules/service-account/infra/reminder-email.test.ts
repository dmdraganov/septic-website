import assert from 'node:assert/strict';
import { test } from 'node:test';
import { reminderEmail } from './reminder-email';

test('renders all reminder events in both formats with a Moscow date and a cabinet link', () => {
  const date = new Date('2026-11-21T08:00:00Z');
  const end = new Date('2026-11-21T10:00:00Z');
  const accountUrl = 'https://example.test/account?tab=visits&from=email';
  const cases = [
    ['visit_scheduled', 'Визит специалиста согласован', end, /11:00–13:00/],
    ['visit_due', 'Напоминание о визите специалиста', null, /11:00/],
    ['visit_changed', 'Время визита изменилось', end, /11:00–13:00/],
    ['visit_cancelled', 'Визит специалиста отменён', null, /11:00/],
    ['service_due', 'Плановое обслуживание септика', null, /21 ноября 2026/],
  ] as const;

  for (const [kind, title, eventEnd, expectedDate] of cases) {
    const { subject, text, html } = reminderEmail({
      kind,
      date,
      end: eventEnd,
      accountUrl,
    });

    assert.equal(
      subject,
      kind === 'service_due'
        ? 'Обслуживание септика — Септима'
        : 'Визит специалиста — Септима'
    );
    assert.ok(html.includes(`>${title}</h1>`));
    assert.match(html, expectedDate);
    assert.match(text, expectedDate);
    assert.ok(text.endsWith(accountUrl));
    assert.match(
      html,
      /href="https:\/\/example\.test\/account\?tab=visits&amp;from=email"[^>]*>Открыть личный кабинет<\/a>/
    );
  }
});
