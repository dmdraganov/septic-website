import { CreateRequestDto } from '../infra/models/request';
import { requestRepository } from '../infra/repositories/request.repo';

export async function createRequest(dto: CreateRequestDto) {
  const result = await requestRepository.create(dto, true);
  if (result.length === 0) {
    throw new Error(`Failed to create request: ${dto}`);
  }
  return result;
}
