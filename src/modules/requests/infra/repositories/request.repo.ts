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
import {
  PublicSubmissionConflict,
  type PublicSubmission,
} from '../../domain/public-submission';

type FindRequestOptions = DbQueryOptions<
  {
    status: RequestStatus;
  },
  'createdAt' | 'updatedAt'
>;

export class RequestRepository {
  constructor(private readonly db: DbClient) {}

  async findPublicSubmission({ id, hash }: PublicSubmission) {
    const [request] = await this.db
      .select({
        id: requestsTable.id,
        hash: requestsTable.publicSubmissionHash,
      })
      .from(requestsTable)
      .where(eq(requestsTable.publicSubmissionId, id));
    if (!request) return;
    if (request.hash !== hash) throw new PublicSubmissionConflict();
    return { id: request.id };
  }

  create(
    input: CreateRequestDto & { userId: number; submissionId: string }
  ): Promise<{ id: number }[]>;
  create(
    input: CreateRequestDto,
    publicSubmission: PublicSubmission
  ): Promise<{ id: number }[]>;
  async create(input: CreateRequestDto, publicSubmission?: PublicSubmission) {
    return this.db.transaction(async (tx) => {
      const repository = new RequestRepository(tx);
      if (publicSubmission) {
        const previous =
          await repository.findPublicSubmission(publicSubmission);
        if (previous) return [previous];
        await new ConsentDocumentRepository(tx).assertCurrentRevision(
          input.consentDocumentId
        );
      }
      const insert = tx.insert(requestsTable).values(
        publicSubmission
          ? {
              ...input,
              publicSubmissionId: publicSubmission.id,
              publicSubmissionHash: publicSubmission.hash,
            }
          : input
      );
      const [request] = await (
        publicSubmission
          ? insert.onConflictDoNothing({
              target: requestsTable.publicSubmissionId,
            })
          : insert.onConflictDoNothing({
              target: [requestsTable.userId, requestsTable.submissionId],
            })
      ).returning({
        id: requestsTable.id,
        status: requestsTable.status,
        createdAt: requestsTable.createdAt,
      });
      if (!request) {
        const previous =
          publicSubmission &&
          (await repository.findPublicSubmission(publicSubmission));
        return previous ? [previous] : [];
      }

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
