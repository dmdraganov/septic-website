import Link from 'next/link';
import { X } from 'lucide-react';
import { ResolvedRegion } from '@/shared/presentation/components/AsyncRegion';
import { ReloadDataNotice } from '@/shared/presentation/components/ReloadDataNotice';
import { Pagination } from '@/shared/presentation/components/navigation/Pagination';
import { PaginationHeading } from '@/shared/presentation/components/navigation/PaginationHeading';
import { PageSizeSelect } from '@/shared/presentation/components/navigation/PageSizeSelect';
import {
  activeFilterGroups,
  withoutFilterGroup,
} from '@/shared/presentation/lib/filter-groups';
import { breadcrumbList } from '@/shared/presentation/structured-data/breadcrumbs';
import { JsonLd } from '@/shared/presentation/structured-data/JsonLd';
import {
  catalogHref,
  catalogPageSize,
  catalogPageSizes,
  catalogPath,
  maxCatalogPage,
  type CatalogQuery,
} from '../../../domain/public-catalog';
import type { readCatalogResults } from '../../public-catalog-data';
import { CatalogResultAnnouncement } from '../components/CatalogResultAnnouncement';
import { ProductCard } from '../components/ProductCard';
import { catalogFilterGroups } from '../lib/catalog-filter-groups';
import catalogStyles from '../styles/catalog.module.css';
import styles from '../styles/catalog-page.module.css';

const number = new Intl.NumberFormat('ru-RU');
const plurals = new Intl.PluralRules('ru-RU');
const catalogResultsId = 'catalog-results';

export function CatalogResults({
  value,
  query,
  applied,
  structuredData,
}: {
  value: ReturnType<typeof readCatalogResults>;
  query: CatalogQuery;
  applied: ReturnType<typeof appliedCatalogFilters>;
  structuredData?: { url: URL; title: string };
}) {
  const href = catalogHref(query);
  const sizeOptions = catalogPageSizes.map((value) => ({
    value,
    href: catalogHref({ ...query, page: undefined, pageSize: value }),
  }));
  return (
    <>
      {applied.length > 0 ? (
        <ul className={styles.chips} aria-label="Применённые условия">
          {applied.map((group) => (
            <li key={group.name}>
              <Link
                href={catalogHref(withoutFilterGroup(query, group))}
                scroll={false}
                prefetch={false}
              >
                <span className="sr-only">Снять условие </span>
                <span>
                  <strong>{group.label}:</strong> {group.value}
                </span>
                <X size={16} aria-hidden="true" />
              </Link>
            </li>
          ))}
          {applied.some(({ name }) => name !== 'q') ? (
            <li>
              <Link
                className="text-button"
                href={catalogHref({
                  q: query.q,
                  sort: query.sort,
                  pageSize: query.pageSize,
                })}
                scroll={false}
                prefetch={false}
              >
                Сбросить фильтры
              </Link>
            </li>
          ) : null}
        </ul>
      ) : null}
      <section className={styles.results} aria-labelledby={catalogResultsId}>
        <div className={styles.resultsHeader}>
          <PaginationHeading
            id={catalogResultsId}
            href={href}
            className={styles.resultsHeading}
          >
            Результаты
          </PaginationHeading>
          <PageSizeSelect
            size={query.pageSize ?? catalogPageSize}
            options={sizeOptions}
          />
        </div>
        <span
          id="catalog-result-status"
          role="status"
          aria-atomic="true"
          className="sr-only"
        />
        <p className={styles.paginationPending} role="status">
          Загружаем страницу…
        </p>
        <ResolvedRegion
          value={value}
          errorOperation="products.load_public_page"
          errorFallback={
            <>
              <CatalogResultAnnouncement message="" />
              <ReloadDataNotice
                message="Не удалось загрузить каталог"
                retryLabel="Повторить"
              />
            </>
          }
        >
          {({ rows, total, page, pageSize, hasProducts }) => {
            if (total === 0) {
              const message = hasProducts
                ? 'По заданным условиям ничего не найдено'
                : 'Моделей пока нет в каталоге';
              return (
                <div className={styles.empty}>
                  <p>{message}</p>
                  <CatalogResultAnnouncement message={message} />
                  {hasProducts ? (
                    <Link
                      href={catalogHref({ pageSize: query.pageSize })}
                      className="button secondary"
                      scroll={false}
                    >
                      Показать все модели
                    </Link>
                  ) : null}
                </div>
              );
            }
            const last = Math.min(maxCatalogPage, Math.ceil(total / pageSize));
            const range =
              last > 1
                ? `${number.format((page - 1) * pageSize + 1)}–${number.format(Math.min(page * pageSize, total))} из ${number.format(total)}`
                : `${number.format(total)} ${modelNoun(total)}`;
            return (
              <>
                {structuredData ? (
                  <JsonLd
                    nodes={[
                      breadcrumbList(structuredData.url, structuredData.title),
                      {
                        '@type': 'ItemList',
                        url: structuredData.url.href,
                        numberOfItems: rows.length,
                        itemListElement: rows.map(({ slug, name }, index) => ({
                          '@type': 'ListItem',
                          position: index + 1,
                          name,
                          url: new URL(
                            `${catalogPath}/${slug}`,
                            structuredData.url
                          ).href,
                        })),
                      },
                    ]}
                  />
                ) : null}
                <p className={styles.range}>{range}</p>
                <CatalogResultAnnouncement message={range} />
                <div
                  className={catalogStyles.productGrid}
                  data-single-product={total === 1 || undefined}
                >
                  {rows.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      from={href === catalogPath ? undefined : href}
                    />
                  ))}
                </div>
                {last > 1 ? (
                  <div className={styles.pagination}>
                    <Pagination
                      page={page}
                      last={last}
                      href={(page) =>
                        catalogHref({ ...query, page: String(page) })
                      }
                      focusTarget={catalogResultsId}
                      label="Страницы каталога"
                    />
                  </div>
                ) : null}
              </>
            );
          }}
        </ResolvedRegion>
      </section>
    </>
  );
}

export function appliedCatalogFilters(query: CatalogQuery) {
  return activeFilterGroups(query, catalogFilterGroups(query));
}

function modelNoun(total: number) {
  const plural = plurals.select(total);
  return plural === 'one' ? 'модель' : plural === 'few' ? 'модели' : 'моделей';
}
