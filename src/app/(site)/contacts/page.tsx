import './contacts.css';
import { publicPageMetadata } from '@/shared/config/public-page-metadata';
import { getSiteOrigin } from '@/shared/config/site-origin';
import { breadcrumbList } from '@/shared/presentation/structured-data/breadcrumbs';
import { JsonLd } from '@/shared/presentation/structured-data/JsonLd';
import { ContactRequest } from '@/modules/requests/presentation/ui/widgets/ContactRequest';
import { ContactDetails } from '@/shared/presentation/widgets/ContactDetails';
import { ContactVisit } from '@/app/(site)/contacts/_components/ContactVisit';
import { PageTitle } from '@/shared/presentation/widgets/PageTitle';

const path = '/contacts';
const title = 'Контакты';

export const metadata = publicPageMetadata(path, {
  title,
  description:
    'Контакты Септимы для подбора септика, заказа монтажа и обслуживания оборудования в Москве и Московской области.',
});

export default function Contacts() {
  const origin = getSiteOrigin();

  return (
    <>
      {origin && (
        <JsonLd nodes={[breadcrumbList(new URL(path, origin), title)]} />
      )}
      <PageTitle
        title={title}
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
