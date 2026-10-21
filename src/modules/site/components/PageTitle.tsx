import Link from 'next/link';
import { ChevronRight } from 'lucide-react';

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
export function PageTitle({ title, intro }: { title: string; intro?: string }) {
  return (
    <div className="page-title container">
      <Breadcrumbs title={title} />
      <h1>{title}</h1>
      {intro ? <p className="intro">{intro}</p> : null}
    </div>
  );
}
