import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ProductPage } from '@/modules/site/pages/Product';
import { products } from '@/modules/site/data/site';

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return products.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const product = products.find((item) => item.slug === slug);
  return {
    title: product?.name ?? 'Модель не найдена',
    description: product?.summary,
  };
}

export default async function Product({ params }: Props) {
  const { slug } = await params;
  if (!products.some((item) => item.slug === slug)) notFound();
  return <ProductPage key={slug} slug={slug} />;
}
