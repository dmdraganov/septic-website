export const activeVisitStatuses = ['scheduled', 'confirmed'] as const;

export function isActiveVisit(status: string) {
  return activeVisitStatuses.some((active) => active === status);
}

export function visitHasDetails(visit: {
  endsAt: Date | null;
  address: string | null;
  contact: string | null;
}) {
  return Boolean(visit.endsAt && visit.address && visit.contact);
}
