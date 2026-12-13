import { revalidatePath } from 'next/cache';
import {
  deleteOfficeDocumentDraft,
  publishOfficeDocument,
  saveOfficeDocument,
} from '@/modules/legal-documents/application/office-documents';
import {
  legalDocuments,
  type LegalDocumentKind,
} from '@/modules/legal-documents/domain/legal-document-kind';
import type { FormActionResult } from '@/shared/presentation/components/forms/form-action';
import { requireOfficeAdmin } from '@/modules/auth/presentation/require-office-admin';
import { officeActionFailure } from '@/modules/office/presentation/office-action-failure';
import { officeHref, officeReturnHref } from '@/shared/domain/office-search';
import { documentFormSchema } from './document-form-schema';
import { documentListPath, officeDocumentBack } from './document-navigation';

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
    const { markdown: text, key } = documentFormSchema.parse(
      Object.fromEntries(form)
    );
    const saved = await saveOfficeDocument(actor, kind, text, {
      id,
      previousText,
      key,
    });
    const listPath = documentListPath(kind);
    const editorPath = listPath + '/' + saved.id;
    revalidatePath('/admin/documents');
    revalidatePath(listPath);
    revalidatePath(editorPath);
    revalidatePath(editorPath + '/preview');
    return {
      href: officeHref(editorPath, {
        documentResult: 'saved',
        back: officeDocumentBack(kind, back),
      }),
    };
  } catch (error) {
    const result = officeActionFailure(error);
    return result.reload
      ? {
          ...result,
          error:
            'Черновик изменился. Скопируйте свои правки из режима «Исходный текст», если хотите их сохранить. Загрузка актуальных данных заменит текст в редакторе.',
        }
      : result;
  }
}

export async function deleteDocumentDraft(
  kind: LegalDocumentKind,
  id: number,
  text: string,
  back?: string
): Promise<FormActionResult> {
  try {
    const actor = await requireOfficeAdmin();
    await deleteOfficeDocumentDraft(actor, kind, id, text);
    const listPath = documentListPath(kind);
    const editorPath = listPath + '/' + id;
    revalidatePath('/admin/documents');
    revalidatePath(listPath);
    revalidatePath(editorPath);
    revalidatePath(editorPath + '/preview');
    if (back === '/admin/documents')
      return { href: '/admin/documents?documentResult=deleted' };
    const returnHref = officeReturnHref(back, [listPath]) ?? listPath;
    const query = returnHref.split('#')[0].split('?')[1];
    const params = new URLSearchParams(query);
    params.set('documentResult', 'deleted');
    return { href: listPath + '?' + params };
  } catch (error) {
    return officeActionFailure(error);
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
      actor,
      kind,
      id,
      text,
      restore,
      key,
      currentId
    );
    revalidatePath(legalDocuments[kind].href);
    revalidatePath('/admin/documents');
    revalidatePath(documentListPath(kind));
    revalidatePath(documentListPath(kind) + '/' + id);
    revalidatePath(documentListPath(kind) + '/' + id + '/preview');
    return {
      href: officeHref(documentListPath(kind) + '/' + document.id, {
        documentResult: restore ? 'restored' : 'published',
        from: restore ? String(id) : undefined,
        back: officeDocumentBack(kind, back),
      }),
    };
  } catch (error) {
    const result = officeActionFailure(error);
    return result.reload && !restore
      ? {
          ...result,
          error:
            'Версия изменилась. Откройте актуальный предпросмотр и проверьте изменения.',
        }
      : result;
  }
}
