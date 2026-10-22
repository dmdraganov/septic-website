import type { Metadata } from 'next';
import { ContactEnquiry } from '@/modules/requests/presentation/widgets/ContactEnquiry';
import { ContactDetails } from '@/shared/presentation/widgets/ContactDetails';
import { ContactVisit } from '@/shared/presentation/widgets/contacts/ContactVisit';
import { PageTitle } from '@/shared/presentation/widgets/PageTitle';

export const metadata: Metadata = { title: 'Контакты' };

export default function Contacts() {
  return (
    <>
      <PageTitle
        title="Контакты"
        intro="Обсудим подбор, монтаж или обслуживание. Выберите удобный способ связи."
      />
      <section className="contacts-page container">
        <div>
          <ContactDetails />
          <ContactVisit />
        </div>
        <ContactEnquiry />
      </section>
    </>
  );
}
