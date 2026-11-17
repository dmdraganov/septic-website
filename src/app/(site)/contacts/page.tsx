import './contacts.css';
import type { Metadata } from 'next';
import { ContactRequest } from '@/modules/requests/presentation/ui/widgets/ContactRequest';
import { ContactDetails } from '@/shared/presentation/widgets/ContactDetails';
import { ContactVisit } from '@/app/(site)/contacts/_components/ContactVisit';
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
        <ContactRequest />
      </section>
    </>
  );
}
