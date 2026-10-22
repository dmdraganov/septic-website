import { EnquiryForm } from './EnquiryForm';

export function ContactEnquiry() {
  return (
    <div className="contact-form-panel">
      <h2>Расскажите о вашей задаче</h2>
      <p className="muted">
        Оставьте вводные для подбора оборудования или услуги.
      </p>
      <EnquiryForm />
    </div>
  );
}
