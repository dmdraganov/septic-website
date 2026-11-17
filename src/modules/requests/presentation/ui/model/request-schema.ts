import { phoneInputSchema } from '@/shared/presentation/lib/phone-input';
import { requestSchemaWithConsent } from '../../contracts/request-submission';

export const requestFormSchema = requestSchemaWithConsent.extend({
  phone: phoneInputSchema,
});
