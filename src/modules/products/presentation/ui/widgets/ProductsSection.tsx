import { ResolvedRegion } from '@/shared/presentation/components/AsyncRegion';
import { ReloadDataNotice } from '@/shared/presentation/components/ReloadDataNotice';
import { CardCarousel } from '@/shared/presentation/components/CardCarousel';
import { RequestButton } from '@/modules/requests/presentation/ui/components/RequestButton';
import Link from 'next/link';
import {
  catalogHrefForOverview,
  catalogPath,
} from '../../../domain/public-catalog';
import { readRecommendations } from '../../public-catalog-data';
import { ProductCard } from '../components/ProductCard';
import { CatalogHelp } from './CatalogHelp';
import catalogStyles from '../styles/catalog.module.css';

const titleId = 'products-title';
const title = 'Рекомендуемые модели';

function Unavailable() {
  return (
    <>
      <h2 id={titleId}>{title}</h2>
      <div className={catalogStyles.emptyCatalog}>
        <ReloadDataNotice
          message="Не удалось загрузить каталог"
          retryLabel="Повторить"
        />
        <RequestButton arrow={false} />
      </div>
    </>
  );
}

export function ProductsSection() {
  return (
    <section
      className={`section ${catalogStyles.productsSection}`}
      id="products"
      aria-labelledby={titleId}
    >
      <div className="container">
        <ResolvedRegion
          value={readRecommendations()}
          errorOperation="products.load_catalog"
          errorFallback={<Unavailable />}
        >
          {({ products, overview }) => {
            const catalogHref = catalogHrefForOverview(overview);
            const heading = (
              <div className={catalogStyles.sectionHeading}>
                <h2 id={titleId}>
                  {products.length ? title : 'Подбор оборудования'}
                </h2>
                {catalogHref === catalogPath && (
                  <Link href={catalogHref} className="text-button">
                    Все модели ({overview.total})
                  </Link>
                )}
              </div>
            );
            if (!products.length)
              return (
                <>
                  {heading}
                  <p className="section-intro">
                    Поможем найти решение для вашего участка.
                  </p>
                  <div className={catalogStyles.emptyCatalog}>
                    <RequestButton arrow={false} />
                  </div>
                </>
              );
            return (
              <>
                {heading}
                <p className="section-intro">
                  Подходящая модель зависит от числа пользователей и условий на
                  участке.
                </p>
                <CardCarousel
                  titleId={titleId}
                  labels={{
                    navigation: 'Навигация по моделям',
                    counter: 'Модели',
                    slide: 'Модель',
                    previous: 'Предыдущие модели',
                    next: 'Следующие модели',
                  }}
                  items={products.map((product) => ({
                    key: product.id,
                    content: <ProductCard product={product} />,
                  }))}
                />
                <CatalogHelp />
              </>
            );
          }}
        </ResolvedRegion>
      </div>
    </section>
  );
}
