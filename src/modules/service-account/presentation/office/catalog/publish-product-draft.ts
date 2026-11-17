import { revalidatePath } from 'next/cache';
import { publishOfficeProduct } from '@/modules/products/application/management/office-catalog';
import type { FormActionResult } from '@/shared/presentation/components/forms/form-action';
import { adminId } from '../preview-admin';
import { failure } from '../office-action-support';

export async function publishProductDraft(
  id: number,
  expectedVersion: number,
  fingerprint: string
): Promise<FormActionResult> {
  try {
    await publishOfficeProduct(
      await adminId(),
      id,
      expectedVersion,
      fingerprint
    );
    revalidatePath('/', 'layout');
    return {};
  } catch (error) {
    return failure(error);
  }
}
