import { db, DbClient } from '@/shared/infra/db/db';
import { CreateRequestDto, UpdateRequestDto } from '../models/request';
import { requestsTable } from '@/shared/infra/db/schema';
import { eq } from 'drizzle-orm';
import { DbQueryOptions } from '@/shared/infra/db/model/query-options';
import { RequestStatus } from '../../domain/request-status';

type FindRequestOptions = DbQueryOptions<
  {
    status: RequestStatus;
  },
  'createdAt' | 'updatedAt'
>;

class RequestRepository {
  constructor(private readonly db: DbClient) {}

  async create(input: CreateRequestDto) {
    return this.db
      .insert(requestsTable)
      .values(input)
      .returning({ id: requestsTable.id });
  }

  async update(id: number, input: UpdateRequestDto) {
    return this.db
      .update(requestsTable)
      .set(input)
      .where(eq(requestsTable.id, id))
      .returning();
  }

  async findAll({ filters, pagination, sort }: FindRequestOptions) {
    const resolvedSort = sort
      ? {
          [sort.field]: sort.direction,
        }
      : {
          createdAt: 'desc' as const,
        };
    return this.db.query.requests.findMany({
      with: {
        topic: true,
      },
      where: {
        status: filters?.status,
      },
      orderBy: {
        ...resolvedSort,
        id: 'desc',
      },
      ...pagination,
    });
  }
}

export const requestRepository = new RequestRepository(db);
