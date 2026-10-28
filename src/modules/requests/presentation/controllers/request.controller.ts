import { createRequest } from '../../application/create-request';
import {
  CreateRequestDto,
  createRequestSchema,
} from '../../infra/models/request';

class RequestController {
  async create(dto: CreateRequestDto) {
    const validatedDto = createRequestSchema.parse(dto);
    return createRequest(validatedDto);
  }
}

export const requestController = new RequestController();
