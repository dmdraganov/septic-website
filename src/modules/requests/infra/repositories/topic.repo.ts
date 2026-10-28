import { db } from '@/shared/infra/db/db';
import { CreateRequestTopicDto } from '../models/request-topic';
import { requestTopicsTable } from '@/shared/infra/db/schema';

class RequestTopicRepository {
  async create(input: CreateRequestTopicDto) {
    return db.insert(requestTopicsTable).values(input).returning();
  }

  async findAll() {
    return db.query.requestTopics.findMany();
  }
}

export const requestTopicRepository = new RequestTopicRepository();
