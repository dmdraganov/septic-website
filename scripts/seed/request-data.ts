import type { DbClient } from '@/shared/infra/db/db';
import {
  consentDocumentsTable,
  requestTopicsTable,
} from '@/shared/infra/db/schema';
import { CONSENT_DOCUMENT_TEXT } from '@/shared/presentation/data/consent-document';
import { sql } from 'drizzle-orm';
import { REQUEST_TOPIC_SEEDS } from './data/request-topics';

export async function seedRequestData(db: DbClient) {
  await db
    .insert(requestTopicsTable)
    .values(REQUEST_TOPIC_SEEDS)
    .onConflictDoUpdate({
      target: requestTopicsTable.code,
      set: { name: sql`excluded.name` },
    });
  await db
    .insert(consentDocumentsTable)
    .values({ text: CONSENT_DOCUMENT_TEXT })
    .onConflictDoNothing({
      target: consentDocumentsTable.text,
    });
}
