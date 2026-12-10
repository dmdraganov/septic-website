import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { homeBreadcrumb } from '../../data/navigation';

export function Breadcrumbs({
  title,
  parent,
}: {
  title: string;
  parent?: { href: string; label: string };
}) {
  return (
    <nav className="breadcrumbs" aria-label="Хлебные крошки">
      <Link href={homeBreadcrumb.href}>{homeBreadcrumb.label}</Link>
      <ChevronRight size={20} aria-hidden="true" />
      {parent ? (
        <>
          <Link href={parent.href}>{parent.label}</Link>
          <ChevronRight size={20} aria-hidden="true" />
        </>
      ) : null}
      <span aria-current="page">{title}</span>
    </nav>
  );
}
