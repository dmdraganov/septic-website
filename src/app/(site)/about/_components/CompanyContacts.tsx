import { ContactDetails } from '@/shared/presentation/widgets/ContactDetails';

export function CompanyContacts() {
  return (
    <section className="section about-contacts container">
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
