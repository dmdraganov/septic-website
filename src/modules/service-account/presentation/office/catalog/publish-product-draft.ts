import { publishOfficeProduct } from '@/modules/products/application/management/office-catalog';
import type { FormActionResult } from '@/shared/presentation/components/forms/form-action';
import { adminId } from '../preview-admin';
import { failure } from '../office-action-support';
import { revalidatePublicProduct } from './revalidate-public-product';

export async function publishProductDraft(
  id: number,
  expectedVersion: number,
  fingerprint: string
): Promise<FormActionResult> {
  try {
    const slug = await publishOfficeProduct(
      await adminId(),
      id,
      expectedVersion,
      fingerprint
    );
    revalidatePublicProduct(slug);
    return {};
  } catch (error) {
    return failure(error);
  }
}
