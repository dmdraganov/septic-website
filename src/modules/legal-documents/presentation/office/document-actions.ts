import { revalidatePath } from 'next/cache';
import {
  publishOfficeDocument,
  saveOfficeDocument,
} from '@/modules/legal-documents/application/office-documents';
import {
  legalDocuments,
  type LegalDocumentKind,
} from '@/modules/legal-documents/domain/legal-document-kind';
import type { FormActionResult } from '@/shared/presentation/components/forms/form-action';
import {
  failure,
  requireOfficeAdmin,
} from '@/modules/service-account/presentation/office/office-action-support';
import { officeReturnHref } from '@/modules/service-account/domain/office-search';
import { officeHref } from '@/modules/service-account/presentation/office/office-ui';
import { officeDocumentFormSchema } from '@/modules/service-account/presentation/office/office-form-schemas';

export async function saveDocumentEdit(
  kind: LegalDocumentKind,
  id: number | undefined,
  previousText: string | undefined,
  back: string | undefined,
  form: FormData
): Promise<FormActionResult> {
  'use server';
  try {
    const actor = await requireOfficeAdmin();
    const { markdown: text, key } = officeDocumentFormSchema.parse(
      Object.fromEntries(form)
    );
    const saved = await saveOfficeDocument(actor.id, kind, text, {
      id,
      previousText,
      key,
    });
    const listPath = '/admin/documents/' + kind;
    const editorPath = listPath + '/' + saved.id;
    revalidatePath(listPath);
    revalidatePath(editorPath);
    revalidatePath(editorPath + '/preview');
    return {
      href: officeHref(editorPath, {
        documentResult: 'saved',
        back: officeReturnHref(back, ['/admin/audit']),
      }),
    };
  } catch (error) {
    const result = failure(error);
    return result.reload
      ? {
          ...result,
          error:
            'Черновик изменился. Скопируйте свои правки из режима «Исходный текст», если хотите их сохранить. Загрузка актуальных данных заменит текст в редакторе.',
        }
      : result;
  }
}

export async function publishDocument(
  kind: LegalDocumentKind,
  id: number,
  text: string,
  restore: boolean,
  key: string,
  currentId: number | null,
  back?: string
): Promise<FormActionResult> {
  try {
    const actor = await requireOfficeAdmin();
    const document = await publishOfficeDocument(
      actor.id,
      kind,
      id,
      text,
      restore,
      key,
      currentId
    );
    revalidatePath(legalDocuments[kind].href);
    return {
      href: officeHref('/admin/documents/' + kind + '/' + document.id, {
        documentResult: restore ? 'restored' : 'published',
        from: restore ? String(id) : undefined,
        back: officeReturnHref(back, ['/admin/audit']),
      }),
    };
  } catch (error) {
    return failure(error);
  }
}
