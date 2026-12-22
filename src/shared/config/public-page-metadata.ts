import type { Metadata } from 'next';
import { socialImageSize } from '@/shared/domain/media/image';
import { getSiteOrigin } from './site-origin';

export const siteMetadata = {
  name: 'Новый горизонт',
  title: 'Новый горизонт — септики для загородного дома',
  description:
    'Производство, монтаж и обслуживание септиков в Москве и Московской области. Подбор оборудования для вашего дома и участка.',
};

type SocialImage = { path: string; alt: string };

const defaultImage: SocialImage = {
  path: '/images/og-novy-gorizont-v1.jpg',
  alt: 'Монтаж септика и название компании «Новый горизонт»',
};

export function publicPageMetadata(
  path: string,
  metadata: Metadata = {},
  social: false | { description?: string; image?: SocialImage } = {}
): Metadata {
  const origin = getSiteOrigin();
  if (!origin) return metadata;

  const url = new URL(path, origin);
  const pageMetadata = { ...metadata, alternates: { canonical: url } };
  if (social === false) return pageMetadata;

  const { title } = metadata;
  let socialTitle = siteMetadata.title;
  if (typeof title === 'string') socialTitle = title;
  else if (title)
    socialTitle = 'absolute' in title ? title.absolute : title.default;

  const description = (
    social.description?.trim() ||
    metadata.description?.trim() ||
    siteMetadata.description
  ).replace(/\s+/gu, ' ');
  const characters = Array.from(description);
  const previewDescription =
    characters.length > 200
      ? `${characters
          .slice(0, 199)
          .join('')
          .replace(/\s+\S*$/u, '')}…`
      : description;
  const image = social.image ?? defaultImage;
  const preview = {
    title: socialTitle,
    description: previewDescription,
    images: [
      {
        url: new URL(image.path, origin),
        type: 'image/jpeg',
        ...socialImageSize,
        alt: image.alt,
      },
    ],
  };

  return {
    ...pageMetadata,
    openGraph: {
      ...preview,
      url,
      type: 'website',
      locale: 'ru_RU',
      siteName: siteMetadata.name,
    },
    twitter: { ...preview, card: 'summary_large_image' },
  };
}
