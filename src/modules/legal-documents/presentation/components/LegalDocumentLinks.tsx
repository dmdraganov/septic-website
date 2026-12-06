import Link from 'next/link';
import { legalDocuments } from '../../domain/legal-document-kind';
import styles from '../styles/document-links.module.css';

export function LegalDocumentLinks() {
  return (
    <div className={styles.links}>
      {[
        legalDocuments.privacy,
        legalDocuments.consent,
        legalDocuments['review-publication'],
      ].map(({ href, title }) => (
        <Link key={href} href={href}>
          {title}
        </Link>
      ))}
    </div>
  );
}
