'use client';

import { MessengerLinks } from '../components/contacts/MessengerLinks';
import { serviceArea } from '../data/company';
import { businessHours, phone } from '../data/contacts';
import { Clock3, MapPin, Phone } from 'lucide-react';

export function ContactDetails({
  heading: Heading = 'h3',
}: {
  heading?: 'h2' | 'h3';
}) {
  return (
    <div className="contact-details">
      <div className="contact-item">
        <Phone aria-hidden="true" />
        <div>
          <span className="caption">Позвоните нам</span>
          <a className="contact-phone" href={phone.href}>
            {phone.label}
          </a>
        </div>
      </div>
      <div className="contact-item">
        <Clock3 aria-hidden="true" />
        <div>
          <span className="caption">Часы работы</span>
          <p>{businessHours}</p>
        </div>
      </div>
      <div className="contact-item">
        <MapPin aria-hidden="true" />
        <div>
          <span className="caption">Регион работы</span>
          <p>{serviceArea.join(' и ')}</p>
        </div>
      </div>
      <div className="contact-messengers">
        <Heading className="contact-messengers-heading">
          Удобнее написать?
        </Heading>
        <p className="muted">Расскажите о задаче в мессенджере.</p>
        <MessengerLinks />
      </div>
    </div>
  );
}
