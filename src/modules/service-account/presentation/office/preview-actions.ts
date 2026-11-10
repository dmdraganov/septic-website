import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { requireRole } from '@/modules/auth/application/require-role';
import { sessionCookieName } from '@/modules/auth/presentation/session';
import { publishOfficeProduct } from '@/modules/products/application/management/office-catalog';
import { publishOfficeDocument } from '@/modules/legal-documents/application/office-documents';
import type { LegalDocumentKind } from '@/modules/legal-documents/domain/legal-document-kind';
import { OfficeError } from '../../application/office-commands';
import type { OfficeActionResult } from './action-state';

async function adminId() {
  return (
    await requireRole((await cookies()).get(sessionCookieName)?.value, [
      'admin',
    ])
  ).id;
}

export async function publishProductPreview(
  id: number,
  expectedVersion: number,
  fingerprint: string
): Promise<OfficeActionResult> {
  try {
    await publishOfficeProduct(
      await adminId(),
      id,
      expectedVersion,
      fingerprint
    );
    revalidatePath('/', 'layout');
    return { href: '/admin/catalog/' + id };
  } catch (error) {
    return {
      error:
        error instanceof OfficeError
          ? error.message
          : 'Не удалось опубликовать модель. Проверьте доступ и повторите попытку.',
    };
  }
}

export async function publishDocumentPreview(
  kind: LegalDocumentKind,
  id: number,
  text: string,
  restore: boolean,
  key: string
): Promise<OfficeActionResult> {
  try {
    await publishOfficeDocument(await adminId(), kind, id, text, restore, key);
    revalidatePath('/', 'layout');
    return { href: '/admin/documents/' + kind };
  } catch (error) {
    return {
      error:
        error instanceof OfficeError
          ? error.message
          : 'Не удалось опубликовать документ. Проверьте доступ и повторите попытку.',
    };
  }
}
