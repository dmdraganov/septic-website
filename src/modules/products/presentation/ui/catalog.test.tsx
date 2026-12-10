import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { before, test } from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { productSchema } from '@/modules/products/infra/models/product';
import { CatalogProvider } from './providers/CatalogProvider';
import { ModelSelect } from './components/ModelSelect';
import type { ProductCard as ProductCardComponent } from './components/ProductCard';
import type { ProductCharacteristics as ProductCharacteristicsComponent } from './widgets/ProductCharacteristics';
import type { ProductDescription as ProductDescriptionComponent } from './widgets/ProductDescription';
import type { ProductGallery as ProductGalleryComponent } from './widgets/ProductGallery';

let ProductCard: typeof ProductCardComponent;
let ProductCharacteristics: typeof ProductCharacteristicsComponent;
let ProductDescription: typeof ProductDescriptionComponent;
let ProductGallery: typeof ProductGalleryComponent;

before(() => {
  // Node renders these components without the Next.js CSS pipeline.
  const load = createRequire(import.meta.url);
  const previous = load.extensions['.css'];
  load.extensions['.css'] = (module) => {
    module.exports = new Proxy(
      {},
      {
        get: (_, name) =>
          typeof name === 'string' && name !== '__esModule' ? name : undefined,
      }
    );
  };

  try {
    ({ ProductCard } = load('./components/ProductCard'));
    ({ ProductCharacteristics } = load('./widgets/ProductCharacteristics'));
    ({ ProductDescription } = load('./widgets/ProductDescription'));
    ({ ProductGallery } = load('./widgets/ProductGallery'));
  } finally {
    if (previous) load.extensions['.css'] = previous;
    else delete load.extensions['.css'];
  }
});

const imagePath = '/media/products/930fc816-8784-46be-911c-e535e1f68a7e.webp';

const product = productSchema.parse({
  id: 42,
  slug: 'catalog-model-42',
  name: 'Модель из каталога',
  summary: 'Краткое описание модели',
  description: 'Описание из базы данных',
  price: '123456.50',
  usersMin: 3,
  usersMax: 5,
  performanceM3PerDay: 1.2,
  peakFlowL: 250,
  dischargeType: 'forced',
  heightMm: 2100,
  widthMm: 1100,
  lengthMm: 1300,
  weightKg: 150,
  energyConsumptionKwtPerDay: 1.5,
  depthInflowCm: 60,
  createdAt: new Date('2026-10-24T00:00:00Z'),
  updatedAt: null,
  deletedAt: null,
  images: [
    {
      id: 1,
      path: imagePath,
      alt: 'Фото модели из каталога',
      sortOrder: 0,
      createdAt: new Date('2026-10-24T00:00:00Z'),
    },
  ],
});

test('nested model selectors use the supplied catalog and preserve select props', () => {
  const html = renderToStaticMarkup(
    <CatalogProvider products={[product]}>
      <div>
        <ModelSelect name="model" defaultValue={product.name} />
      </div>
    </CatalogProvider>
  );
  assert.match(html, /name="model"/);
  assert.match(html, /<option value="Модель из каталога" selected="">/);
  assert.equal((html.match(/<option/g) ?? []).length, 2);
});

test('an empty catalog leaves only the empty model option', () => {
  const html = renderToStaticMarkup(
    <CatalogProvider products={[]}>
      <ModelSelect emptyLabel="Выберите модель" />
    </CatalogProvider>
  );
  assert.match(html, /Выберите модель/);
  assert.equal((html.match(/<option/g) ?? []).length, 1);
});

test('request model selectors submit database IDs while displaying product names', () => {
  const html = renderToStaticMarkup(
    <CatalogProvider products={[product]}>
      <ModelSelect name="productId" valueKey="id" defaultValue={product.id} />
    </CatalogProvider>
  );
  assert.match(html, /name="productId"/);
  assert.match(
    html,
    /<option value="42" selected="">Модель из каталога<\/option>/
  );
});

test('cards render database prices, images and specifications', () => {
  const html = renderToStaticMarkup(<ProductCard product={product} />);
  assert.match(html, /href="\/products\/catalog-model-42"/);
  assert.match(html, /123\s456,5\s₽/);
  assert.match(html, /3–5\sчеловек/);
  assert.match(html, /1,2\sм³\/сутки/);
  assert.match(html, /Принудительный/);
  assert.ok(html.includes(`src="${imagePath}?w=640"`));
  assert.ok(html.includes(`${imagePath}?w=384 384w`));
  assert.match(html, /<img[^>]*loading="lazy"[^>]*sizes="auto, /);
  assert.match(html, /Краткое описание модели/);
});

test('characteristics use database units and handle a fixed user count', () => {
  const html = renderToStaticMarkup(
    <ProductCharacteristics
      product={{ ...product, usersMin: 5, dischargeType: 'gravity' }}
    />
  );
  assert.match(html, /5\sчеловек/);
  assert.doesNotMatch(html, /5–5/);
  assert.match(html, /60\sсм/);
  assert.match(html, /2\s100\sмм/);
  assert.match(html, /250\sл/);
  assert.match(html, /Самотёчный/);
  assert.match(html, /вода движется за счёт уклона трубы/);
});

test('missing database images and descriptions do not render mock content', () => {
  const html = renderToStaticMarkup(
    <>
      <ProductCard product={{ ...product, images: [], description: null }} />
      <ProductGallery name={product.name} images={[]} />
      <ProductDescription description={null} />
    </>
  );
  assert.match(html, /Фото скоро появится/);
  assert.match(html, /Фото готовится/);
  assert.doesNotMatch(html, /<img/);
  assert.doesNotMatch(html, /id="description-title"/);
});

test('cards and galleries ignore legacy public photos', () => {
  const images = [
    { ...product.images[0], path: '/images/production-team.webp' },
  ];
  const html = renderToStaticMarkup(
    <>
      <ProductCard product={{ ...product, images }} />
      <ProductGallery name={product.name} images={images} />
    </>
  );
  assert.doesNotMatch(html, /<img/);
});

test('the gallery serves responsive photos and lightweight thumbnail candidates', () => {
  const secondPath =
    '/media/products/7cf05025-46ee-4754-ba27-8dc9316b5b67.webp';
  const html = renderToStaticMarkup(
    <ProductGallery
      name={product.name}
      images={[...product.images, { path: secondPath, alt: 'Вид сбоку' }]}
    />
  );
  assert.ok(html.includes(`src="${imagePath}?w=640"`));
  assert.ok(html.includes(`src="${secondPath}?w=80"`));
  assert.ok(html.includes(`${secondPath}?w=240 240w`));
  assert.ok(!html.includes(`src="${secondPath}"`));
  assert.ok(!html.includes(`${secondPath}?w=640`));
  assert.equal((html.match(/<img[^>]*fetchPriority="high"/g) ?? []).length, 1);
  assert.match(html, /Модель из каталога: Фото модели из каталога/);
  assert.doesNotMatch(html, /installation-hero|production-team|septic-product/);
});

test('the gallery uses the authenticated media URL for office previews', () => {
  const path = `/api/admin${imagePath}`;
  const html = renderToStaticMarkup(
    <ProductGallery
      name={product.name}
      images={[{ path, alt: 'Фото черновика' }]}
    />
  );
  assert.ok(html.includes(`src="${path}"`));
  assert.ok(!html.includes(`${path}?w=`));
});
