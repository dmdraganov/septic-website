import { inArray, sql, type SQLWrapper } from 'drizzle-orm';
import { REQUEST_STATUSES } from '@/modules/requests/domain/request-status';

const activeVisitStatuses = ['scheduled', 'confirmed'] as const;

export function isCancelledVisitStatus(status: SQLWrapper) {
  return inArray(status, ['cancelled', 'missed']);
}

export function visitMatchesReminder(status: SQLWrapper, kind: SQLWrapper) {
  return sql`case when ${kind} = 'visit_cancelled'
    then ${isCancelledVisitStatus(status)}
    else ${kind} in ('visit_scheduled', 'visit_due', 'visit_changed')
      and ${inArray(status, activeVisitStatuses)}
  end`;
}

type ReminderSource = Record<
  | 'userId'
  | 'requestId'
  | 'equipmentId'
  | 'visitId'
  | 'visitVersion'
  | 'kind'
  | 'eventAt',
  SQLWrapper
>;

export function reminderSourceIsCurrent(source: ReminderSource) {
  const {
    userId,
    requestId,
    equipmentId,
    visitId,
    visitVersion,
    kind,
    eventAt,
  } = source;

  return sql`case
    when ${visitId} is not null then exists (
      select 1 from service_visits source_visit
      join requests source_request on source_request.id = source_visit.request_id
      where source_visit.id = ${visitId}
        and source_visit.request_id = ${requestId}
        and source_visit.version = ${visitVersion}
        and source_request.user_id = ${userId}
        and ${visitMatchesReminder(sql`source_visit.status`, kind)}
    )
    when ${requestId} is not null then ${kind} in ('visit_scheduled', 'visit_due') and exists (
      select 1 from requests source_request
      where source_request.id = ${requestId}
        and source_request.user_id = ${userId}
        and source_request.status = ${REQUEST_STATUSES.scheduled}
        and source_request.scheduled_at = ${eventAt}
    )
    else ${kind} = 'service_due' and exists (
      select 1 from equipment source_equipment
      where source_equipment.id = ${equipmentId}
        and source_equipment.user_id = ${userId}
        and source_equipment.next_service_on = (${eventAt} at time zone 'Europe/Moscow')::date
    )
  end`;
}
