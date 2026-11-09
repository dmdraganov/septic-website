import { db, DbClient } from '@/shared/infra/db/db';
import {
  CreateRequestDto,
  UpdateRequestDto,
  updateRequestSchema,
} from '../models/request';
import {
  requestStatusHistoryTable,
  requestsTable,
} from '@/shared/infra/db/schema';
import { and, eq, ne } from 'drizzle-orm';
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
    return this.db.transaction(async (tx) => {
      const [request] = await tx.insert(requestsTable).values(input).returning({
        id: requestsTable.id,
        status: requestsTable.status,
        createdAt: requestsTable.createdAt,
      });
      if (!request) return [];

      await tx.insert(requestStatusHistoryTable).values({
        requestId: request.id,
        status: request.status,
        changedAt: request.createdAt,
      });
      return [{ id: request.id }];
    });
  }

  async update(id: number, input: UpdateRequestDto) {
    return this.db
      .update(requestsTable)
      .set(updateRequestSchema.parse(input))
      .where(eq(requestsTable.id, id))
      .returning();
  }

  async changeStatus(id: number, status: RequestStatus, changedBy: number) {
    return this.db.transaction(async (tx) => {
      const [request] = await tx
        .update(requestsTable)
        .set({ status })
        .where(and(eq(requestsTable.id, id), ne(requestsTable.status, status)))
        .returning();
      if (!request) return;

      await tx
        .insert(requestStatusHistoryTable)
        .values({ requestId: id, status, changedBy });
      return request;
    });
  }

  async findStatusHistory(id: number) {
    return this.db
      .select()
      .from(requestStatusHistoryTable)
      .where(eq(requestStatusHistoryTable.requestId, id))
      .orderBy(requestStatusHistoryTable.id);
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
