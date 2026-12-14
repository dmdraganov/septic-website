import type { FormActionResult } from '@/shared/presentation/components/forms/form-action';
import type { OfficeCommandResult } from '@/shared/domain/office-operation';
import { executeOfficeCommand } from '../../application/office-commands';
import type { OfficeCommand } from '../../domain/office-command';
import { failure, token } from './office-action-support';

export async function runOfficeForm(
  data: FormData,
  operation: OfficeCommand['operation'],
  success: (
    result: OfficeCommandResult,
    input: Record<string, FormDataEntryValue>
  ) => FormActionResult = () => ({ message: 'Изменения сохранены.' })
): Promise<FormActionResult> {
  try {
    const input = { ...Object.fromEntries(data), operation };
    const result = await executeOfficeCommand(await token(), input);
    return success(result, input);
  } catch (error) {
    return failure(error);
  }
}
