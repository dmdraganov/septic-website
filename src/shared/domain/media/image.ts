export const imageMimeTypes = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;
export const avatarMaxBytes = 2 * 1024 * 1024;
export const productImageMaxBytes = 10 * 1024 * 1024;
export const socialImageSize = { width: 1200, height: 630 } as const;

export const productThumbnailWidths = [80, 160, 240];
export const productPhotoWidths = [
  320, 384, 480, 640, 768, 960, 1200, 1440, 1920,
];
const productImageWidths = [...productThumbnailWidths, ...productPhotoWidths];

export function parseProductImageWidth(value: string) {
  return productImageWidths.find((width) => String(width) === value);
}

const mediaKinds = ['avatars', 'products', 'reviews'] as const;
export type MediaKind = (typeof mediaKinds)[number];

export function isMediaKind(kind: string): kind is MediaKind {
  return mediaKinds.some((value) => value === kind);
}

export function isMediaFilename(filename: string) {
  return (
    filename.length === 41 &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.webp$/.test(
      filename
    )
  );
}

export function mediaPath(kind: MediaKind, filename: string) {
  return `/media/${kind}/${filename}`;
}

export function mediaFilename(kind: MediaKind, path: string) {
  const prefix = mediaPath(kind, '');
  const filename = path.slice(prefix.length);
  return path.startsWith(prefix) && isMediaFilename(filename) ? filename : null;
}

export function profileAvatarPath(path: string | null | undefined) {
  return path && mediaFilename('avatars', path) ? path : null;
}

export class ImageUploadError extends Error {
  constructor(
    readonly status: 400 | 413 | 415,
    message: string
  ) {
    super(message);
    this.name = 'ImageUploadError';
  }
}
