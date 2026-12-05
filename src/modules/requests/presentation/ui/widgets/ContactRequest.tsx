import { RequestForm } from './RequestForm';
import styles from '../styles/contact-request.module.css';

export function ContactRequest() {
  return (
    <div className={styles.contactFormPanel}>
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
