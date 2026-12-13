import { ChevronRight } from 'lucide-react';
import { SiteLink as Link } from './SiteLink';
import { homeBreadcrumb } from '../../data/navigation';

export function Breadcrumbs({
  title,
  ancestors = [],
}: {
  title: string;
  ancestors?: readonly { href: string; label: string }[];
}) {
  return (
    <nav className="breadcrumbs" aria-label="Хлебные крошки">
      <Link href={homeBreadcrumb.href}>{homeBreadcrumb.label}</Link>
      {ancestors.map(({ href, label }) => (
        <span className="breadcrumb-segment" key={href}>
          <ChevronRight size={20} aria-hidden="true" />
          <Link href={href}>{label}</Link>
        </span>
      ))}
      <span className="breadcrumb-segment">
        <ChevronRight size={20} aria-hidden="true" />
        <span aria-current="page">{title}</span>
      </span>
    </nav>
  );
}
