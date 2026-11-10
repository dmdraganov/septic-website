import { ConsentDocumentRepository } from '@/modules/legal-documents/infra/repositories/consent-document.repo';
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
import { eq } from 'drizzle-orm';
import { DbQueryOptions } from '@/shared/infra/db/model/query-options';
import type { RequestStatus } from '../../domain/request-status';

type FindRequestOptions = DbQueryOptions<
  {
    status: RequestStatus;
  },
  'createdAt' | 'updatedAt'
>;

export class RequestRepository {
  constructor(private readonly db: DbClient) {}

  async create(input: CreateRequestDto, checkConsent = false) {
    return this.db.transaction(async (tx) => {
      if (checkConsent)
        await new ConsentDocumentRepository(tx).assertCurrentRevision(
          input.consentDocumentId
        );
      const insert = tx.insert(requestsTable).values(input);
      const [request] = await (
        input.submissionId
          ? insert.onConflictDoNothing({
              target: [requestsTable.userId, requestsTable.submissionId],
            })
          : insert
      ).returning({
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
