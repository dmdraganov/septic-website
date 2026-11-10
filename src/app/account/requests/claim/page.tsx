import { AccountSection } from '../../AccountSection';
import { requireAccountUser } from '../../account-session';
import {
  Field,
  OfficeForm,
} from '@/modules/service-account/presentation/office/OfficeForm';
import { redeemRequest } from '@/modules/service-account/presentation/office/customer-actions';
import '@/modules/service-account/presentation/office/office.css';

export default async function ClaimPage() {
  await requireAccountUser('/account/requests/claim');
  return (
    <AccountSection title="Привязать заявку">
      <div className="office-public-form">
        <p>
          Введите номер заявки и восьмизначный код, который передал сотрудник
          «Септимы».
        </p>
        <OfficeForm action={redeemRequest} submit="Привязать заявку">
          <Field
            name="requestId"
            label="Номер заявки"
            type="number"
            min="1"
            required
          />
          <Field name="code" label="Код подтверждения" maxLength={8} required />
        </OfficeForm>
      </div>
    </AccountSection>
  );
}
