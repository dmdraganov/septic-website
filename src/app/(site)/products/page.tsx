import { redirect } from 'next/navigation';
import { publicPageMetadata } from '@/shared/config/public-page-metadata';
import { getSiteOrigin } from '@/shared/config/site-origin';
import { PageTitle } from '@/shared/presentation/widgets/PageTitle';
import {
  catalogHref,
  catalogHrefForOverview,
  catalogPath,
  parseCatalogQuery,
  type CatalogQuery,
  type CatalogSearchParams,
} from '@/modules/products/domain/public-catalog';
import {
  readCatalogResults,
  readPublicCatalogOverview,
} from '@/modules/products/presentation/public-catalog-data';
import { CatalogControls } from '@/modules/products/presentation/ui/widgets/CatalogControls';
import { CatalogHelp } from '@/modules/products/presentation/ui/widgets/CatalogHelp';
import {
  appliedCatalogFilters,
  CatalogResults,
} from '@/modules/products/presentation/ui/widgets/CatalogResults';
import styles from '@/modules/products/presentation/ui/styles/catalog-page.module.css';

type Props = { searchParams: Promise<CatalogSearchParams> };

const title = 'Каталог септиков';

function indexableCatalogPath(
  query: CatalogQuery,
  applied: ReturnType<typeof appliedCatalogFilters>
) {
  if (query.sort || query.pageSize || applied.length) return undefined;
  return catalogHref({ page: query.page });
}

export async function generateMetadata({ searchParams }: Props) {
  const [{ query }, overview] = await Promise.all([
    searchParams.then(parseCatalogQuery),
    readPublicCatalogOverview(),
  ]);
  const path = indexableCatalogPath(query, appliedCatalogFilters(query));
  return publicPageMetadata(path ?? catalogPath, {
    title,
    description:
      'Сравните септики по числу пользователей, производительности, типу отвода и цене оборудования.',
    robots: {
      index:
        catalogHrefForOverview(overview) === catalogPath && path !== undefined,
      follow: true,
    },
  });
}

export default async function CatalogPage({ searchParams }: Props) {
  const overview = await readPublicCatalogOverview();
  const href = catalogHrefForOverview(overview);
  if (overview && href !== catalogPath) redirect(href);

  const { query, corrected } = parseCatalogQuery(await searchParams);
  if (corrected) redirect(catalogHref(query));

  const value = readCatalogResults(query);
  if (query.page) {
    // Resolve the page bound before streaming so direct links receive a temporary HTTP redirect.
    const result = await value.catch(() => undefined);
    if (result && result.page !== Number(query.page)) {
      redirect(catalogHref({ ...query, page: String(result.page) }));
    }
  }
  const applied = appliedCatalogFilters(query);
  const path = indexableCatalogPath(query, applied);
  const origin = href === catalogPath ? getSiteOrigin() : undefined;
  const structuredData =
    path && origin ? { url: new URL(path, origin), title } : undefined;

  return (
    <div>
      <PageTitle title={title} />
      <div className={`container ${styles.content}`}>
        <CatalogControls
          query={query}
          filterCount={applied.filter(({ name }) => name !== 'q').length}
        />
        <CatalogResults
          query={query}
          value={value}
          applied={applied}
          structuredData={structuredData}
        />
        <CatalogHelp withRequest />
      </div>
    </div>
  );
}
