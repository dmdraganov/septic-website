import { publicPageMetadata } from '@/shared/config/public-page-metadata';
import { getSiteOrigin } from '@/shared/config/site-origin';
import { legalDetails } from '@/shared/config/legal-details';
import { breadcrumbList } from '@/shared/presentation/structured-data/breadcrumbs';
import { JsonLd } from '@/shared/presentation/structured-data/JsonLd';
import { ContactRequest } from '@/modules/requests/presentation/ui/widgets/ContactRequest';
import { ContactDetails } from '@/shared/presentation/widgets/ContactDetails';
import { businessHours, phone } from '@/shared/presentation/data/contacts';
import { ContactVisit } from '@/app/(site)/contacts/_components/ContactVisit';
import { PageTitle } from '@/shared/presentation/widgets/PageTitle';
import { ArrowDown } from 'lucide-react';
import contactsStyles from './contacts.module.css';

const path = '/contacts';
const title = 'Контакты компании «Новый горизонт»';

export const dynamic = 'force-dynamic';

export const metadata = publicPageMetadata(path, {
  title: 'Контакты, телефон и часы работы',
  description: `Подбор септика, монтаж и обслуживание в Москве и Московской области. Телефон ${phone.label}, часы работы ${businessHours}. Можно оставить заявку на сайте.`,
});

export default function Contacts() {
  const origin = getSiteOrigin();
  const { name, address, inn, ogrn, email } = legalDetails.company;
  const companyRows = [
    { label: 'Изготовитель', value: name },
    { label: 'Юридический адрес', value: address },
    { label: 'ИНН', value: inn },
    { label: ogrn.trim().length === 15 ? 'ОГРНИП' : 'ОГРН', value: ogrn },
    {
      label: 'По вопросам персональных данных',
      value: email,
      href: 'mailto:' + email.trim(),
    },
  ].filter(({ value }) => value.trim());

  return (
    <>
      {origin && (
        <JsonLd nodes={[breadcrumbList(new URL(path, origin), title)]} />
      )}
      <PageTitle
        title={title}
        intro="Обсудим подбор, монтаж или обслуживание. Выберите удобный способ связи."
      />
      <div className={`${contactsStyles.contactsPage} container`}>
        <div>
          <a
            className={`arrow-link ${contactsStyles.contactFormLink}`}
            href="#contact-request"
          >
            Оставить заявку
            <ArrowDown size={20} aria-hidden="true" />
          </a>
          <ContactDetails heading="h2" />
          <ContactVisit />
        </div>
        <ContactRequest />
        {companyRows.length > 0 && (
          <section
            className={contactsStyles.contactRequisites}
            aria-labelledby="contact-requisites-title"
          >
            <h2 id="contact-requisites-title">Реквизиты компании</h2>
            <dl>
              {companyRows.map(({ label, value, href }) => (
                <div key={label}>
                  <dt className="caption">{label}</dt>
                  <dd>{href ? <a href={href}>{value}</a> : value}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}
      </div>
    </>
  );
}
