import { createRequest } from '../../application/create-request';
import type { PublicSubmission } from '../../domain/public-submission';
import {
  CreateRequestDto,
  createRequestSchema,
} from '../../infra/models/request';

class RequestController {
  async create(dto: CreateRequestDto, submission: PublicSubmission) {
    const validatedDto = createRequestSchema.parse(dto);
    return createRequest(validatedDto, submission);
  }
}

export const requestController = new RequestController();
