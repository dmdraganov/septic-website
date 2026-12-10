import assert from 'node:assert/strict';
import { test } from 'node:test';
import sharp from 'sharp';
import { localMedia } from '@/shared/infra/media/local-media';
import { mediaBindings } from '@/shared/infra/media/media-bindings';
import { GET } from './route';

test('resizes existing product photos and rechecks publication on cache hits', async (t) => {
  const filename = '930fc816-8784-46be-911c-e535e1f68a7e.webp';
  const path = `/media/products/${filename}`;
  const context = { params: Promise.resolve({ kind: 'products', filename }) };
  const photo = await sharp({
    create: { width: 640, height: 480, channels: 3, background: '#456' },
  })
    .webp()
    .toBuffer();
  const read = t.mock.method(localMedia, 'read', async () => photo);
  let published = true;
  const exists = t.mock.method(
    mediaBindings,
    'existsPublic',
    async () => published
  );
  const getVariant = (width: string) =>
    GET(new Request(`http://localhost${path}?w=${width}`), context);

  assert.equal((await getVariant('123')).status, 400);
  assert.equal(exists.mock.callCount(), 0);

  const [first, second] = await Promise.all([
    getVariant('160'),
    getVariant('160'),
  ]);
  assert.equal(first.status, 200);
  assert.equal(second.status, 200);
  assert.equal(first.headers.get('Content-Type'), 'image/webp');
  const variant = Buffer.from(await first.arrayBuffer());
  const { width, height } = await sharp(variant).metadata();
  assert.deepEqual([width, height], [160, 120]);
  assert.deepEqual(Buffer.from(await second.arrayBuffer()), variant);
  assert.equal(read.mock.callCount(), 1);
  assert.deepEqual(read.mock.calls[0]?.arguments, ['products', path]);

  published = false;
  assert.equal((await getVariant('160')).status, 404);
  assert.equal(exists.mock.callCount(), 3);
  assert.equal(read.mock.callCount(), 1);
});
