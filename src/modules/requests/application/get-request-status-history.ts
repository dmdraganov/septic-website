import { requestRepository } from '../infra/repositories/request.repo';

export function getRequestStatusHistory(id: number) {
  return requestRepository.findStatusHistory(id);
}
