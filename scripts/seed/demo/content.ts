import { LegalDocumentRepository } from '@/modules/legal-documents/infra/repositories/legal-document.repo';
import { officeProduct } from '@/modules/products/application/management/office-catalog';
import type { DbClient } from '@/shared/infra/db/db';
import { officeAudit } from '@/shared/infra/db/office-operation';
import { productDraftsTable } from '@/shared/infra/db/schema';

export async function seedDemoProductDraft(
  tx: DbClient,
  adminId: number,
  productId: number
) {
  const current = await officeProduct(productId, tx);
  if (!current || current.draft) return;

  const data = { ...current.data, summary: 'Демо · новая редакция карточки' };
  const [draft] = await tx
    .insert(productDraftsTable)
    .values({
      productId,
      data,
      images: [...current.images].reverse(),
      version: current.version + 1,
    })
    .onConflictDoNothing()
    .returning({ productId: productDraftsTable.productId });
  if (draft) {
    await officeAudit(tx, adminId, 'productDraft', productId, {
      from: current.data,
      to: data,
    });
  }
}

export async function seedDemoDocuments(
  tx: DbClient,
  adminId: number,
  consent: string,
  privacy: string,
  reviewPublication: string
) {
  for (const [kind, published] of [
    ['consent', consent],
    ['privacy', privacy],
    ['review-publication', reviewPublication],
  ] as const) {
    const text =
      published + '\n\n## Демо-редакция\n\nТекст для проверки редактора.';
    const draft = await new LegalDocumentRepository(tx, kind).createDraft(text);
    await officeAudit(tx, adminId, 'documentDraft', draft.id, {
      kind,
      from: null,
      to: draft.text,
    });
  }
}
