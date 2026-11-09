import type { RequestStatus } from '../domain/request-status';
import { requestRepository } from '../infra/repositories/request.repo';

export function changeRequestStatus(
  id: number,
  status: RequestStatus,
  changedBy: number
) {
  return requestRepository.changeStatus(id, status, changedBy);
}
