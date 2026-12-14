import { phoneInputSchema } from '@/shared/presentation/lib/phone-input';
import { requestSchemaWithConsent } from '../../contracts/request-submission';

export const requestFormSchema = requestSchemaWithConsent
  .omit({ address: true })
  .extend({ phone: phoneInputSchema });
