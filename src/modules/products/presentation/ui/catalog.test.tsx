// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { productSchema } from '@/modules/products/infra/models/product';
import { CatalogProvider } from './providers/CatalogProvider';
import { ModelSelect } from './components/ModelSelect';
import { ProductCard } from './components/ProductCard';
import { ProductCharacteristics } from './widgets/ProductCharacteristics';
import { ProductDescription } from './widgets/ProductDescription';
import { ProductGallery } from './widgets/ProductGallery';

const imagePath = '/media/products/930fc816-8784-46be-911c-e535e1f68a7e.webp';

afterEach(cleanup);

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
  render(
    <CatalogProvider products={[product]}>
      <div>
        <ModelSelect
          aria-label="Модель"
          name="model"
          defaultValue={product.name}
        />
      </div>
    </CatalogProvider>
  );
  expect(screen.getByRole('combobox', { name: 'Модель' })).toMatchObject({
    name: 'model',
    value: product.name,
  });
  expect(screen.getAllByRole('option')).toHaveLength(2);
});

test('an empty catalog leaves only the empty model option', () => {
  render(
    <CatalogProvider products={[]}>
      <ModelSelect emptyLabel="Выберите модель" />
    </CatalogProvider>
  );
  expect(screen.getAllByRole('option')).toHaveLength(1);
  expect(screen.getByRole('option', { name: 'Выберите модель' })).toMatchObject(
    {
      value: '',
      selected: true,
    }
  );
});

test('request model selectors submit database IDs while displaying product names', () => {
  render(
    <form aria-label="Заявка">
      <CatalogProvider products={[product]}>
        <ModelSelect name="productId" valueKey="id" defaultValue={product.id} />
      </CatalogProvider>
    </form>
  );
  expect(screen.getByRole('option', { name: product.name })).toMatchObject({
    selected: true,
  });
  const form = screen.getByRole('form', { name: 'Заявка' });
  if (!(form instanceof HTMLFormElement))
    throw new Error('Expected request form');
  expect(new FormData(form).get('productId')).toBe('42');
});

test('cards render database prices, images and specifications', () => {
  const html = renderToStaticMarkup(<ProductCard product={product} />);
  expect(html).toMatch(/href="\/products\/catalog-model-42"/);
  expect(html).toMatch(/123\s456,5\s₽/);
  expect(html).toMatch(/3–5\sчеловек/);
  expect(html).toMatch(/1,2\sм³\/сутки/);
  expect(html).toMatch(/Принудительный/);
  expect(html).toContain(`src="${imagePath}?w=640"`);
  expect(html).toContain(`${imagePath}?w=384 384w`);
  expect(html).toMatch(/<img[^>]*loading="lazy"[^>]*sizes="auto, /);
  expect(html).toMatch(/Краткое описание модели/);
});

test('characteristics use database units and handle a fixed user count', () => {
  const html = renderToStaticMarkup(
    <ProductCharacteristics
      product={{ ...product, usersMin: 5, dischargeType: 'gravity' }}
    />
  );
  expect(html).toMatch(/5\sчеловек/);
  expect(html).not.toMatch(/5–5/);
  expect(html).toMatch(/60\sсм/);
  expect(html).toMatch(/2\s100\sмм/);
  expect(html).toMatch(/250\sл/);
  expect(html).toMatch(/Самотёчный/);
  expect(html).toMatch(/вода движется за счёт уклона трубы/);
});

test('missing database images and descriptions do not render mock content', () => {
  const html = renderToStaticMarkup(
    <>
      <ProductCard product={{ ...product, images: [], description: null }} />
      <ProductGallery name={product.name} images={[]} />
      <ProductDescription description={null} />
    </>
  );
  expect((html.match(/Фото готовится/g) ?? []).length).toBe(2);
  expect(html).not.toMatch(/<img/);
  expect(html).not.toMatch(/id="description-title"/);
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
  expect(html).not.toMatch(/<img/);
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
  expect(html).toContain(`src="${imagePath}?w=640"`);
  expect(html).toContain(`src="${secondPath}?w=80"`);
  expect(html).toContain(`${secondPath}?w=240 240w`);
  expect(html).not.toContain(`src="${secondPath}"`);
  expect(html).not.toContain(`${secondPath}?w=640`);
  expect((html.match(/<img[^>]*fetchPriority="high"/g) ?? []).length).toBe(1);
  expect(html).toMatch(/Модель из каталога: Фото модели из каталога/);
  expect(html).not.toMatch(/installation-hero|production-team|septic-product/);
});

test('the gallery uses the authenticated media URL for office previews', () => {
  const path = `/api/admin${imagePath}`;
  const html = renderToStaticMarkup(
    <ProductGallery
      name={product.name}
      images={[{ path, alt: 'Фото черновика' }]}
    />
  );
  expect(html).toContain(`src="${path}"`);
  expect(html).not.toContain(`${path}?w=`);
});
