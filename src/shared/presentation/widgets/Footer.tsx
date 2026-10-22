'use client';

import { phone } from '../data/contacts';
import { Brand } from '../components/Brand';
import Link from 'next/link';
import { MessengerLinks } from '../components/contacts/MessengerLinks';
import { NavigationLinks } from '../components/navigation/NavigationLinks';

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
            <a href={phone.href}>{phone.label}</a>
            <p>С 9:00 до 19:00</p>
            <p>Москва и Московская область</p>
            <MessengerLinks compact />
          </div>
        </div>
        <div className="footer-bottom">
          <span>© 2026 Септима</span>
          <div className="footer-documents">
            <Link href="/privacy">Политика обработки персональных данных</Link>
            <Link href="/consent">
              Согласие на обработку персональных данных
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
