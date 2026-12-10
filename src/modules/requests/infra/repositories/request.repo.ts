import type { DbClient } from '@/shared/infra/db/db';
import {
  CreateRequestDto,
  UpdateRequestDto,
  updateRequestSchema,
} from '../models/request';
import {
  requestStatusHistoryTable,
  requestsTable,
} from '@/shared/infra/db/schema';
import { and, eq } from 'drizzle-orm';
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

  async findAccountSubmission(userId: number, submissionId: string) {
    const [request] = await this.db
      .select({ id: requestsTable.id, hash: requestsTable.submissionHash })
      .from(requestsTable)
      .where(
        and(
          eq(requestsTable.userId, userId),
          eq(requestsTable.submissionId, submissionId)
        )
      );
    return request;
  }

  async insertWithHistory(
    input: CreateRequestDto,
    options?:
      | { publicSubmission: PublicSubmission }
      | { submissionHash: string }
      | { changedBy: number }
  ) {
    const publicSubmission =
      options && 'publicSubmission' in options
        ? options.publicSubmission
        : undefined;
    const changedBy =
      options && 'changedBy' in options ? options.changedBy : undefined;
    const insert = this.db.insert(requestsTable).values(
      publicSubmission
        ? {
            ...input,
            publicSubmissionId: publicSubmission.id,
            publicSubmissionHash: publicSubmission.hash,
          }
        : options && 'submissionHash' in options
          ? { ...input, submissionHash: options.submissionHash }
          : input
    );
    const [request] = await (
      changedBy !== undefined
        ? insert
        : insert.onConflictDoNothing({
            target: publicSubmission
              ? requestsTable.publicSubmissionId
              : [requestsTable.userId, requestsTable.submissionId],
          })
    ).returning({
      id: requestsTable.id,
      status: requestsTable.status,
      createdAt: requestsTable.createdAt,
    });
    if (!request) return undefined;

    await this.db.insert(requestStatusHistoryTable).values({
      requestId: request.id,
      status: request.status,
      changedAt: request.createdAt,
      changedBy,
    });
    return { id: request.id };
  }

  async update(id: number, input: UpdateRequestDto) {
    return this.db
      .update(requestsTable)
      .set(updateRequestSchema.parse(input))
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
