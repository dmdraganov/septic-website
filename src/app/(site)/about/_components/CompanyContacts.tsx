import { ContactDetails } from '@/shared/presentation/widgets/ContactDetails';
import aboutStyles from '../about.module.css';

export function CompanyContacts() {
  return (
    <section className={`section ${aboutStyles.aboutContacts} container`}>
      <div>
        <h2>Давайте познакомимся</h2>
        <p className="section-intro">
          Расскажите о вашем доме — начнём с решения вашей задачи.
        </p>
      </div>
      <ContactDetails />
    </section>
  );
}
