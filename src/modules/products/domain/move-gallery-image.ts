export function moveGalleryImage<Image>(
  images: readonly Image[],
  from: number,
  to: number
): Image[] {
  const ordered = [...images];
  const [image] = ordered.splice(from, 1);
  ordered.splice(to, 0, image);
  return ordered;
}
