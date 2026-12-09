import z from 'zod';
import { officeCommandSchema } from '../../../domain/office-command';

export function visitFormTimes(fields: Record<string, unknown>) {
  const { visitDate, visitEndDate, separateEndDay, startsAt, endsAt } = fields;
  if (typeof visitDate !== 'string') return {};

  const endDate = separateEndDay === 'on' ? visitEndDate : visitDate;
  return {
    startsAt: joinDateTime(visitDate, startsAt),
    endsAt: joinDateTime(endDate, endsAt),
  };
}

function joinDateTime(date: unknown, time: unknown) {
  return typeof date === 'string' && typeof time === 'string'
    ? date + 'T' + time
    : '';
}

const orderedVisitSchema = officeCommandSchema.refine(
  (command) =>
    command.operation !== 'scheduleVisit' || command.endsAt > command.startsAt,
  {
    path: ['endsAt'],
    error: 'Укажите окончание после начала.',
  }
);

export const visitScheduleFormSchema = z.preprocess(
  (input) =>
    input && typeof input === 'object' && 'visitDate' in input
      ? { ...input, ...visitFormTimes(input) }
      : input,
  orderedVisitSchema
);
