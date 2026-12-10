import {
  mediaFilename,
  productPhotoWidths,
  productThumbnailWidths,
} from '@/shared/domain/media/image';

export function ProductImage({
  src,
  alt,
  sizes,
  thumbnail = false,
  primary = false,
}: {
  src: string;
  alt: string;
  sizes?: string;
  thumbnail?: boolean;
  primary?: boolean;
}) {
  const isPublic = mediaFilename('products', src) !== null;
  const widths = thumbnail ? productThumbnailWidths : productPhotoWidths;
  const fallbackWidth = thumbnail ? 80 : 640;
  const srcSet = isPublic
    ? widths.map((width) => `${src}?w=${width} ${width}w`).join(', ')
    : undefined;

  return (
    // The public media route serves a bounded srcSet and checks publication even on cache hits.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      alt={alt}
      width={fallbackWidth}
      height={(fallbackWidth * 3) / 4}
      decoding="async"
      loading={primary ? 'eager' : 'lazy'}
      fetchPriority={primary ? 'high' : 'low'}
      sizes={isPublic ? (thumbnail ? '70px' : sizes) : undefined}
      srcSet={srcSet}
      src={isPublic ? `${src}?w=${fallbackWidth}` : src}
    />
  );
}
