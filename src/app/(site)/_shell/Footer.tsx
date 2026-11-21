'use client';

import { serviceArea } from '@/shared/presentation/data/company';
import { phone } from '@/shared/presentation/data/contacts';
import { Brand } from '@/shared/presentation/components/Brand';
import { LegalDocumentLinks } from '@/modules/legal-documents/presentation/components/LegalDocumentLinks';
import { MessengerLinks } from '@/shared/presentation/components/contacts/MessengerLinks';
import { NavigationLinks } from '@/shared/presentation/components/navigation/NavigationLinks';

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-main">
          <div>
            <Brand />
            <p>
              Производство, монтаж
              <br />и обслуживание септиков
            </p>
          </div>
          <nav aria-label="Навигация в подвале">
            <NavigationLinks />
          </nav>
          <div className="footer-contact">
            <div className="footer-contact-group">
              <a href={phone.href}>{phone.label}</a>
              <p>{serviceArea.join(' и ')}</p>
            </div>
            <div className="footer-contact-group">
              <p>С 9:00 до 19:00</p>
              <MessengerLinks compact />
            </div>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© 2026 Септима</span>
          <LegalDocumentLinks />
        </div>
      </div>
    </footer>
  );
}
