import type {
  productOptions,
  staffDirectory,
} from '../../../infra/office/lookups.queries';
import type {
  requestOverview,
  requestReviewInvitation,
} from '../../../infra/office/requests.queries';

export type RequestDetailData = NonNullable<
  Awaited<ReturnType<typeof requestOverview>>
> &
  Awaited<ReturnType<typeof requestReviewInvitation>>;
export type RequestSnapshot = { requestId: number; revision: number };
export type Staff = Awaited<ReturnType<typeof staffDirectory>>;
export type Products = Awaited<ReturnType<typeof productOptions>>;
