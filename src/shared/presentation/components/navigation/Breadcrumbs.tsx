import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { homeBreadcrumb } from '../../data/navigation';

export function Breadcrumbs({
  title,
  product = false,
  parent,
}: {
  title: string;
  product?: boolean;
  parent?: { href: string; label: string };
}) {
  const parentLink = product
    ? { href: '/#products', label: 'Продукция' }
    : parent;
  return (
    <nav className="breadcrumbs" aria-label="Хлебные крошки">
      <Link href={homeBreadcrumb.href}>{homeBreadcrumb.label}</Link>
      <ChevronRight size={20} aria-hidden="true" />
      {parentLink ? (
        <>
          <Link href={parentLink.href}>{parentLink.label}</Link>
          <ChevronRight size={20} aria-hidden="true" />
        </>
      ) : null}
      <span aria-current="page">{title}</span>
    </nav>
  );
}
