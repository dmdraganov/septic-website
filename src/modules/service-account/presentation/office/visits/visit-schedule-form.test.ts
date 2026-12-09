import assert from 'node:assert/strict';
import { test } from 'node:test';
import { freeVisitWindows } from './free-visit-windows';
import { visitScheduleFormSchema } from './visit-schedule-form';

const form = {
  operation: 'scheduleVisit',
  requestId: '1',
  visitDate: '2026-12-09',
  startsAt: '15:30',
  endsAt: '16:30',
  address: 'Истра, Лесная, 10',
  contact: '+7 999 123-45-67',
  key: '7936c994-8300-49c3-85cc-f3bd8cff77a5',
};

test('calendar visits use one selected day unless another end date was requested', () => {
  for (const overnight of [false, true]) {
    const visit = visitScheduleFormSchema.parse({
      ...form,
      endsAt: overnight ? '01:00' : '16:30',
      separateEndDay: overnight ? 'on' : undefined,
      visitEndDate: '2026-12-10',
    });
    assert.equal(visit.operation, 'scheduleVisit');
    assert.equal(visit.startsAt, '2026-12-09T15:30');
    assert.equal(
      visit.endsAt,
      overnight ? '2026-12-10T01:00' : '2026-12-09T16:30'
    );
  }

  const invalid = visitScheduleFormSchema.safeParse({
    ...form,
    endsAt: '14:00',
  });
  assert.equal(invalid.success, false);
  assert.equal(invalid.error?.issues[0]?.path[0], 'endsAt');
});

test('same-day free windows exclude current time and overlapping visits', () => {
  const windows = freeVisitWindows(
    '2026-12-09',
    [
      {
        startsAt: '2026-12-09T10:00:00+03:00',
        endsAt: '2026-12-09T12:00:00+03:00',
      },
      {
        startsAt: '2026-12-09T11:00:00+03:00',
        endsAt: '2026-12-09T13:00:00+03:00',
      },
      {
        startsAt: '2026-12-09T16:30:00+03:00',
        endsAt: '2026-12-10T00:30:00+03:00',
      },
    ],
    new Date('2026-12-09T09:30:00+03:00')
  );
  assert.deepEqual(windows, [
    {
      start: new Date('2026-12-09T09:31:00+03:00'),
      end: new Date('2026-12-09T10:00:00+03:00'),
    },
    {
      start: new Date('2026-12-09T13:00:00+03:00'),
      end: new Date('2026-12-09T16:30:00+03:00'),
    },
  ]);
});
