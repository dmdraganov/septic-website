import { ContactDetails } from '../modules/site/components/Contacts';
import { EnquiryForm } from '../modules/site/components/Enquiry';
import { PageTitle } from '../modules/site/components/PageTitle';

export function Contacts() {
  return (
    <>
      <PageTitle
        title="Контакты"
        intro="Обсудим подбор, монтаж или обслуживание. Выберите удобный способ связи."
      />
      <section className="contacts-page container">
        <div>
          <ContactDetails />
          <div className="contact-visit">
            <h3>Встречу согласуем заранее</h3>
            <p className="muted">
              Позвоните, чтобы обсудить выезд на участок или встречу с нашей
              командой.
            </p>
          </div>
        </div>
        <div className="contact-form-panel">
          <h2>Расскажите о вашей задаче</h2>
          <p className="muted">
            Оставьте вводные для подбора оборудования или услуги.
          </p>
          <EnquiryForm />
        </div>
      </section>
    </>
  );
}
