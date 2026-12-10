import { z } from 'zod';
import { productDischargeTypeSchema } from './discharge-type';

export const catalogPageSizes = ['10', '20', '50'] as const;
export const catalogPageSize = catalogPageSizes[0];
export const maxCatalogPage = 10_000;
export const catalogPath = '/products';
const homeProductsPath = '/#products';

export type PublicCatalogOverview = {
  total: number;
  recommended: number;
};

export function catalogHrefForOverview(overview: PublicCatalogOverview | null) {
  return overview && overview.total > overview.recommended
    ? catalogPath
    : homeProductsPath;
}

function wholeNumber(min: number, max: number, message: string) {
  return z
    .string()
    .trim()
    .regex(/^\d+$/, message)
    .refine((value) => Number(value) >= min && Number(value) <= max, message)
    .transform((value) => String(Number(value)));
}

const optionalField = <T extends z.ZodType>(schema: T) =>
  z.preprocess(
    (value) => (typeof value === 'string' && !value.trim() ? undefined : value),
    schema.optional()
  );

const price = optionalField(
  wholeNumber(0, 100_000_000, 'Укажите целую сумму от 0 до 100 000 000 ₽.')
);

const filterFields = {
  users: optionalField(
    wholeNumber(1, 2_147_483_647, 'Укажите целое число от 1 до 2 147 483 647.')
  ),
  discharge: optionalField(productDischargeTypeSchema),
  minPrice: price,
  maxPrice: price,
};

function reversedPrices({
  minPrice,
  maxPrice,
}: {
  minPrice?: string;
  maxPrice?: string;
}) {
  return (
    minPrice !== undefined &&
    maxPrice !== undefined &&
    Number(minPrice) > Number(maxPrice)
  );
}

export const catalogFilterSchema = z
  .object(filterFields)
  .refine((filters) => !reversedPrices(filters), {
    path: ['maxPrice'],
    message: 'Цена «от» не может быть больше цены «до».',
  });

export const catalogSearchSchema = z.object({
  q: optionalField(
    z
      .string()
      .trim()
      .refine(
        (value) => !value.includes('\0') && Array.from(value).length <= 100,
        'Введите название длиной до 100 символов.'
      )
  ),
});

const catalogSort = z.enum(['price-asc', 'price-desc', 'name-asc']);
const catalogPage = wholeNumber(1, maxCatalogPage, 'Неверный номер страницы.');
const catalogSize = z.enum(catalogPageSizes);

type CatalogFilters = z.output<typeof catalogFilterSchema>;
export type CatalogQuery = CatalogFilters &
  z.output<typeof catalogSearchSchema> & {
    sort?: z.output<typeof catalogSort>;
    page?: string;
    pageSize?: z.output<typeof catalogSize>;
  };
export type CatalogSearchParams = Record<string, string | string[] | undefined>;

const fields = {
  ...catalogSearchSchema.shape,
  ...filterFields,
  sort: catalogSort.optional(),
  page: catalogPage.optional(),
  pageSize: catalogSize.optional(),
};

export function parseCatalogQuery(raw: CatalogSearchParams) {
  const { q, users, discharge, minPrice, maxPrice, sort, page, pageSize } =
    fields;
  const query: CatalogQuery = {
    q: q.safeParse(raw.q).data,
    users: users.safeParse(raw.users).data,
    discharge: discharge.safeParse(raw.discharge).data,
    minPrice: minPrice.safeParse(raw.minPrice).data,
    maxPrice: maxPrice.safeParse(raw.maxPrice).data,
    sort: sort.safeParse(raw.sort).data,
    page: page.safeParse(raw.page).data,
    pageSize: pageSize.safeParse(raw.pageSize).data,
  };
  if (query.page === '1') delete query.page;
  if (query.pageSize === catalogPageSize) delete query.pageSize;
  if (reversedPrices(query)) {
    delete query.minPrice;
    delete query.maxPrice;
  }
  return {
    query,
    corrected: Object.keys(fields).some(
      (name) => raw[name] !== query[name as keyof CatalogQuery]
    ),
  };
}

export function catalogHref(query: CatalogQuery = {}) {
  const params = new URLSearchParams();
  for (const name of Object.keys(fields) as (keyof CatalogQuery)[]) {
    const value = query[name];
    if (!value || (name === 'page' && value === '1')) continue;
    if (name === 'pageSize' && value === catalogPageSize) continue;
    params.set(name, value);
  }
  const search = params.toString();
  return search ? `${catalogPath}?${search}` : catalogPath;
}

export function catalogReturnHref(from: string | string[] | undefined) {
  if (typeof from !== 'string' || !from.startsWith(`${catalogPath}?`))
    return undefined;
  const params = new URLSearchParams(from.slice(catalogPath.length + 1));
  const { query } = parseCatalogQuery(Object.fromEntries(params));
  // Exact serialization also rejects duplicates, unknown keys and fragments.
  return from === catalogHref(query) ? from : undefined;
}
