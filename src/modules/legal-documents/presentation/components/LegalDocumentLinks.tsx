import Link from 'next/link';

export function LegalDocumentLinks() {
  return (
    <div className="footer-documents">
      <Link href="/privacy">Политика обработки персональных данных</Link>
      <Link href="/consent">Согласие на обработку персональных данных</Link>
    </div>
  );
}
