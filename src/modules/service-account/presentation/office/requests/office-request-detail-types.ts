import type { clientList } from '../../../infra/office/clients.queries';
import type { crewRows } from '../../../infra/office/visits.queries';
import type {
  productOptions,
  staffDirectory,
} from '../../../infra/office/lookups.queries';
import type { requestDetail } from '../../../infra/office/requests.queries';

export type RequestDetailData = NonNullable<
  Awaited<ReturnType<typeof requestDetail>>
>;
export type RequestSnapshot = { requestId: number; revision: number };
export type Staff = Awaited<ReturnType<typeof staffDirectory>>;
export type Crews = Awaited<ReturnType<typeof crewRows>>;
export type Products = Awaited<ReturnType<typeof productOptions>>;
export type Accounts = Awaited<ReturnType<typeof clientList>>;
export type ActiveVisit = RequestDetailData['visits'][number]['visit'];
export type LastContact = {
  entry: RequestDetailData['events'][number]['entry'];
  at: Date;
};
