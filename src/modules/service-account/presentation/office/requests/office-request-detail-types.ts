import type {
  productOptions,
  staffDirectory,
} from '../../../infra/office/lookups.queries';
import type {
  requestEquipment,
  requestNotifications,
  requestOverview,
  requestRelations,
  requestReviewInvitation,
  requestVisits,
} from '../../../infra/office/requests.queries';

export type RequestDetailData = NonNullable<
  Awaited<ReturnType<typeof requestOverview>>
> &
  Awaited<ReturnType<typeof requestNotifications>> &
  Awaited<ReturnType<typeof requestReviewInvitation>> &
  Awaited<ReturnType<typeof requestRelations>> & {
    equipment: Awaited<ReturnType<typeof requestEquipment>>;
    visits: Awaited<ReturnType<typeof requestVisits>>;
  };
export type RequestSnapshot = { requestId: number; revision: number };
export type Staff = Awaited<ReturnType<typeof staffDirectory>>;
export type Products = Awaited<ReturnType<typeof productOptions>>;
export type ActiveVisit = RequestDetailData['visits'][number];
