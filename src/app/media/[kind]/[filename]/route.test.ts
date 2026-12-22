import { expect, test, vi } from 'vitest';
import sharp from 'sharp';
import { localMedia } from '@/shared/infra/media/local-media';
import { mediaBindings } from '@/shared/infra/media/media-bindings';
import { GET } from './route';

test('resizes existing product photos and rechecks publication on cache hits', async () => {
  const filename = '930fc816-8784-46be-911c-e535e1f68a7e.webp';
  const path = `/media/products/${filename}`;
  const context = { params: Promise.resolve({ kind: 'products', filename }) };
  const photo = await sharp({
    create: { width: 640, height: 480, channels: 3, background: '#456' },
  })
    .webp()
    .toBuffer();
  const read = vi
    .spyOn(localMedia, 'read')
    .mockImplementation(async () => photo);
  let published = true;
  const exists = vi
    .spyOn(mediaBindings, 'existsPublic')
    .mockImplementation(async () => published);
  const getVariant = (width: string) =>
    GET(new Request(`http://localhost${path}?w=${width}`), context);

  expect((await getVariant('123')).status).toBe(400);
  expect(exists).not.toHaveBeenCalled();

  const [first, second] = await Promise.all([
    getVariant('160'),
    getVariant('160'),
  ]);
  expect(first.status).toBe(200);
  expect(second.status).toBe(200);
  expect(first.headers.get('Content-Type')).toBe('image/webp');
  const variant = Buffer.from(await first.arrayBuffer());
  const { width, height } = await sharp(variant).metadata();
  expect([width, height]).toStrictEqual([160, 120]);
  expect(Buffer.from(await second.arrayBuffer())).toStrictEqual(variant);
  expect(read).toHaveBeenCalledTimes(1);
  expect(read).toHaveBeenCalledWith('products', path);

  published = false;
  expect((await getVariant('160')).status).toBe(404);
  expect(exists).toHaveBeenCalledTimes(3);
  expect(read).toHaveBeenCalledTimes(1);
});
