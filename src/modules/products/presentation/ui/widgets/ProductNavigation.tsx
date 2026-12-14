import { Breadcrumbs } from '@/shared/presentation/components/navigation/Breadcrumbs';
import { ArrowLeft } from 'lucide-react';
import { SiteLink as Link } from '@/shared/presentation/components/navigation/SiteLink';
import { catalogLabel } from '@/shared/presentation/data/navigation';
import productDetailsStyles from '../styles/product-details.module.css';

export function ProductNavigation({
  name,
  catalogHref,
  returnHref,
}: {
  name: string;
  catalogHref: string;
  returnHref?: string;
}) {
  return (
    <>
      <Breadcrumbs
        title={name}
        ancestors={[{ href: catalogHref, label: catalogLabel }]}
      />
      <nav
        className={productDetailsStyles.productCatalogNavigation}
        aria-label="Навигация по каталогу"
        data-return-to-results={returnHref ? true : undefined}
      >
        <Link className="arrow-link" href={returnHref ?? catalogHref}>
          <ArrowLeft size={20} aria-hidden="true" />
          <span>{returnHref ? 'К результатам' : 'Все модели'}</span>
        </Link>
      </nav>
    </>
  );
}
