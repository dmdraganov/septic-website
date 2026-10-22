import { ChevronRight } from 'lucide-react';
import Link from 'next/link';

export function Breadcrumbs({
  title,
  product = false,
}: {
  title: string;
  product?: boolean;
}) {
  return (
    <nav className="breadcrumbs" aria-label="Хлебные крошки">
      <Link href="/">Главная</Link>
      <ChevronRight size={20} aria-hidden="true" />
      {product ? (
        <>
          <Link href="/#products">Продукция</Link>
          <ChevronRight size={20} aria-hidden="true" />
        </>
      ) : null}
      <span aria-current="page">{title}</span>
    </nav>
  );
}
