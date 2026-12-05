import { RequestForm } from './RequestForm';

export function ContactRequest() {
  return (
    <div className="contact-form-panel">
      <h2 id="contact-request" tabIndex={-1}>
        Расскажите о вашей задаче
      </h2>
      <p className="muted">
        Оставьте вводные для подбора оборудования или услуги.
      </p>
      <RequestForm />
    </div>
  );
}
