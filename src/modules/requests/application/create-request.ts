import { createHash } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { ConsentDocumentRepository } from '@/modules/legal-documents/infra/repositories/consent-document.repo';
import { productCatalogRepository } from '@/modules/products/infra/product-catalog.repo';
import { db } from '@/shared/infra/db/db';
import {
  createRequestSchema,
  type CreateRequestDto,
} from '../infra/models/request';
import { RequestRepository } from '../infra/repositories/request.repo';
import { requestTopicRepository } from '../infra/repositories/topic.repo';

export function publicSubmissionFor(id: string, input: CreateRequestDto) {
  return {
    id,
    hash: createHash('sha256').update(JSON.stringify(input)).digest('hex'),
  };
}

const maxReferenceId = 2_147_483_647;

type PublicRequestInput = {
  name: string;
  phone: string;
  locality: string;
  address?: string;
  topicId: number;
  productId: number | null;
  text: string;
  consentVersionId: number;
  submissionId: string;
};

export function createPublicRequest(
  input: PublicRequestInput,
  userId: number | null
) {
  // Keep the fingerprint compatible with submissions already saved.
  const dto = {
    userId,
    name: input.name,
    phone: input.phone,
    locality: input.locality,
    ...(input.address ? { address: input.address } : {}),
    topicId: input.topicId,
    productId: input.productId,
    text: input.text || null,
    consentDocumentId: input.consentVersionId,
  };
  const submission = publicSubmissionFor(input.submissionId, dto);

  return db.transaction(async (tx) => {
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtextextended(${submission.id}, 6840121))`
    );
    const requests = new RequestRepository(tx);
    const previous = await requests.findPublicSubmission(submission);
    if (previous) return { kind: 'saved', ...previous } as const;

    if (
      input.topicId > maxReferenceId ||
      !(await requestTopicRepository.findForSubmission(tx, input.topicId))
    )
      return { kind: 'topic-unavailable' } as const;

    // Match the seed transaction's lock order: topic, consent, product.
    await new ConsentDocumentRepository(tx).assertCurrentRevision(
      input.consentVersionId
    );
    if (
      input.productId !== null &&
      (input.productId > maxReferenceId ||
        !(await productCatalogRepository.findForSubmission(
          tx,
          input.productId
        )))
    )
      return { kind: 'product-unavailable' } as const;

    const saved =
      (await requests.insertWithHistory(createRequestSchema.parse(dto), {
        publicSubmission: submission,
      })) ?? (await requests.findPublicSubmission(submission));
    if (!saved) throw new Error('Public request was not saved');
    return { kind: 'saved', ...saved } as const;
  });
}
