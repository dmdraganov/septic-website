'use server';

import { revalidatePath } from 'next/cache';
import { requireRole } from '@/modules/auth/application/require-role';
import { saveOfficeDocument } from '@/modules/legal-documents/application/office-documents';
import type { LegalDocumentKind } from '@/modules/legal-documents/domain/legal-document-kind';
import type { FormActionResult } from '@/shared/presentation/components/forms/form-action';
import { token, failure } from '../office-action-support';
import { officeReturnHref } from '../../../domain/office-search';
import { officeHref } from '../office-ui';
import { officeDocumentFormSchema } from '../office-form-schemas';

export async function saveDocumentEdit(
  kind: LegalDocumentKind,
  id: number | undefined,
  previousText: string | undefined,
  back: string | undefined,
  form: FormData
): Promise<FormActionResult> {
  try {
    const actor = await requireRole(await token(), ['admin']);
    const { markdown: text, key } = officeDocumentFormSchema.parse(
      Object.fromEntries(form)
    );
    const saved = await saveOfficeDocument(
      kind,
      text,
      id,
      previousText,
      actor.id,
      key
    );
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
