import { Breadcrumbs } from '@/shared/presentation/components/navigation/Breadcrumbs';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';

export function ProductNavigation({ name }: { name: string }) {
  return (
    <>
      <Breadcrumbs title={name} product />
      <nav
        className="product-catalog-navigation"
        aria-label="Навигация по каталогу"
      >
        <Link className="arrow-link" href="/#products">
          <ArrowLeft size={20} aria-hidden="true" />
          <span>Все модели</span>
        </Link>
      </nav>
    </>
  );
}
