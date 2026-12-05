import { Breadcrumbs } from '@/shared/presentation/components/navigation/Breadcrumbs';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import productDetailsStyles from '../styles/product-details.module.css';

export function ProductNavigation({ name }: { name: string }) {
  return (
    <>
      <Breadcrumbs title={name} product />
      <nav
        className={productDetailsStyles.productCatalogNavigation}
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
