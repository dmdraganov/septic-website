import { LegalDocumentRepository } from '@/modules/legal-documents/infra/repositories/legal-document.repo';
import { officeProduct } from '@/modules/products/application/management/office-catalog';
import type { DbClient } from '@/shared/infra/db/db';
import { officeAudit } from '@/shared/infra/db/office-operation';
import { productDraftsTable } from '@/shared/infra/db/schema';

const revisedTanos3Summary =
  'Компактная станция для дачи или небольшого дома на 1–3 человек';

export async function seedDemoProductDraft(
  tx: DbClient,
  adminId: number,
  productId: number
) {
  const current = await officeProduct(productId, tx);
  if (!current || current.draft) return;

  const data = { ...current.data, summary: revisedTanos3Summary };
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
  for (const [kind, published, clarification] of [
    [
      'consent',
      consent,
      'Если номер телефона изменился после подачи заявки, укажите прежний номер и примерную дату обращения. Это поможет найти заявку.',
    ],
    [
      'privacy',
      privacy,
      'Для уточнения контактных данных откройте профиль в личном кабинете или напишите оператору по указанному выше адресу.',
    ],
    [
      'review-publication',
      reviewPublication,
      'Чтобы отозвать согласие на публикацию, приложите ссылку на отзыв или укажите модель и примерную дату публикации.',
    ],
  ] as const) {
    const text = `${published}\n\n## Как найти ваше обращение\n\n${clarification}`;
    const draft = await new LegalDocumentRepository(tx, kind).createDraft(text);
    await officeAudit(tx, adminId, 'documentDraft', draft.id, {
      kind,
      from: null,
      to: draft.text,
    });
  }
}
