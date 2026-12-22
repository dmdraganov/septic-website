'use client';

import { serviceArea } from '@/shared/presentation/data/company';
import { phone } from '@/shared/presentation/data/contacts';
import { Brand } from '@/shared/presentation/components/Brand';
import { LegalDocumentLinks } from '@/modules/legal-documents/presentation/components/LegalDocumentLinks';
import { MessengerLinks } from '@/shared/presentation/components/contacts/MessengerLinks';
import { NavigationLinks } from '@/shared/presentation/components/navigation/NavigationLinks';
import footerStyles from './footer.module.css';

export function Footer({ catalogHref }: { catalogHref: string }) {
  return (
    <footer className={footerStyles.siteFooter}>
      <div className="container">
        <div className={footerStyles.footerMain}>
          <div>
            <Brand />
            <p>
              Производство, монтаж
              <br />и обслуживание септиков
            </p>
          </div>
          <nav aria-label="Навигация в подвале">
            <NavigationLinks catalogHref={catalogHref} />
          </nav>
          <div className={footerStyles.footerContact}>
            <div className={footerStyles.footerContactGroup}>
              <a href={phone.href}>{phone.label}</a>
              <p>{serviceArea.join(' и ')}</p>
            </div>
            <div className={footerStyles.footerContactGroup}>
              <p>С 9:00 до 19:00</p>
              <MessengerLinks compact />
            </div>
          </div>
        </div>
        <div className={footerStyles.footerBottom}>
          <span>© 2026 Новый горизонт</span>
          <LegalDocumentLinks />
        </div>
      </div>
    </footer>
  );
}
