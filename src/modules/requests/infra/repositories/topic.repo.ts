import { db, type DbClient } from '@/shared/infra/db/db';
import { eq } from 'drizzle-orm';
import { CreateRequestTopicDto } from '../models/request-topic';
import { requestTopicsTable } from '@/shared/infra/db/schema';

class RequestTopicRepository {
  async create(input: CreateRequestTopicDto) {
    return db.insert(requestTopicsTable).values(input).returning();
  }

  async findAll() {
    return db.query.requestTopics.findMany();
  }

  async findForSubmission(tx: DbClient, id: number) {
    const [topic] = await tx
      .select({ id: requestTopicsTable.id })
      .from(requestTopicsTable)
      .where(eq(requestTopicsTable.id, id))
      .for('key share');
    return topic;
  }
}

export const requestTopicRepository = new RequestTopicRepository();
