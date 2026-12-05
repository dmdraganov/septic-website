import Link from 'next/link';
import styles from '../styles/document-links.module.css';

export function LegalDocumentLinks() {
  return (
    <div className={styles.links}>
      <Link href="/privacy">Политика обработки персональных данных</Link>
      <Link href="/consent">Согласие на обработку персональных данных</Link>
    </div>
  );
}
