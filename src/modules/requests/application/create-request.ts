import { createHash } from 'node:crypto';
import type { PublicSubmission } from '../domain/public-submission';
import { CreateRequestDto } from '../infra/models/request';
import { requestRepository } from '../infra/repositories/request.repo';

export function findPublicSubmission(submission: PublicSubmission) {
  return requestRepository.findPublicSubmission(submission);
}

export function publicSubmissionFor(
  id: string,
  input: CreateRequestDto
): PublicSubmission {
  return {
    id,
    hash: createHash('sha256').update(JSON.stringify(input)).digest('hex'),
  };
}

export async function createRequest(
  dto: CreateRequestDto,
  submission: PublicSubmission
) {
  const result = await requestRepository.create(dto, submission);
  if (result.length === 0) {
    throw new Error(`Failed to create request: ${dto}`);
  }
  return result;
}
