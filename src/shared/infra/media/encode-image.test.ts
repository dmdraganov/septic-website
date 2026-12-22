import { randomBytes } from 'node:crypto';
import { assert, expect, test } from 'vitest';
import sharp from 'sharp';
import { avatarMaxBytes, ImageUploadError } from '@/shared/domain/media/image';
import { readImageForm } from '@/shared/presentation/media/upload-request';
import { encodeImage } from './encode-image';

function file(bytes: Buffer, type: string) {
  return new File([new Uint8Array(bytes)], 'photo', { type });
}

function uploadStatus(status: ImageUploadError['status']) {
  return (error: unknown) =>
    error instanceof ImageUploadError && error.status === status;
}

test('resizes and rotates a photo, writes WebP and strips its metadata', async () => {
  const jpeg = await sharp({
    create: { width: 1800, height: 900, channels: 3, background: '#f30' },
  })
    .jpeg()
    .withMetadata({ orientation: 6 })
    .toBuffer();

  const avatar = await encodeImage(file(jpeg, 'image/jpeg'), 'avatar');
  const product = await encodeImage(file(jpeg, 'image/jpeg'), 'product');
  const small = await sharp(avatar).metadata();
  const large = await sharp(product).metadata();
  expect(small.format).toBe('webp');
  expect([small.width, small.height]).toStrictEqual([256, 512]);
  expect([large.width, large.height]).toStrictEqual([900, 1800]);
  expect(small.exif).toBe(undefined);
});

test('small transparent images keep their dimensions and alpha', async () => {
  const png = await sharp({
    create: { width: 16, height: 8, channels: 4, background: '#f306' },
  })
    .png()
    .toBuffer();
  const webp = await encodeImage(file(png, 'image/png'), 'avatar');
  const fromWebp = await encodeImage(file(webp, 'image/webp'), 'avatar');
  const metadata = await sharp(fromWebp).metadata();
  expect([metadata.width, metadata.height]).toStrictEqual([16, 8]);
  expect(metadata.hasAlpha).toBe(true);
});

test('large WebP outputs receive additional compression', async () => {
  const width = 1600;
  const height = 1600;
  const png = await sharp(randomBytes(width * height * 3), {
    raw: { width, height, channels: 3 },
  })
    .png({ compressionLevel: 0 })
    .toBuffer();
  const initial = await sharp(png).webp({ quality: 85 }).toBuffer();
  assert.ok(initial.length > 1024 * 1024);
  const compressed = await encodeImage(file(png, 'image/png'), 'product');
  assert.ok(compressed.length < initial.length);
});

test('rejects disguised, corrupt, animated and oversized photos', async () => {
  const png = await sharp({
    create: { width: 8, height: 4, channels: 4, background: '#f306' },
  })
    .png()
    .toBuffer();
  await expect(
    encodeImage(file(png, 'image/jpeg'), 'avatar')
  ).rejects.toSatisfy(uploadStatus(415));
  await expect(
    encodeImage(file(png.subarray(0, 12), 'image/png'), 'avatar')
  ).rejects.toSatisfy(uploadStatus(400));
  await expect(
    encodeImage(file(Buffer.alloc(avatarMaxBytes + 1), 'image/png'), 'avatar')
  ).rejects.toSatisfy(uploadStatus(413));

  // Two distinct stacked frames are encoded as an animated WebP.
  const frames = Buffer.concat([Buffer.alloc(12, 255), Buffer.alloc(12, 0)]);
  const animatedWebp = await sharp(frames, {
    raw: { width: 2, height: 4, channels: 3, pageHeight: 2 },
  })
    .webp()
    .toBuffer();
  assert.ok((await sharp(animatedWebp).metadata()).pages! > 1);
  await expect(
    encodeImage(file(animatedWebp, 'image/webp'), 'avatar')
  ).rejects.toSatisfy(uploadStatus(415));

  const large = await sharp({
    create: { width: 8000, height: 5100, channels: 3, background: '#000' },
  })
    .png()
    .toBuffer();
  await expect(
    encodeImage(file(large, 'image/png'), 'avatar')
  ).rejects.toSatisfy(uploadStatus(413));
});

test('multipart uploads without Content-Length are bounded during the read', async () => {
  const form = new FormData();
  form.set('file', file(Buffer.alloc(avatarMaxBytes + 65 * 1024), 'image/png'));
  const request = new Request('http://localhost/api/account/avatar', {
    method: 'PUT',
    body: form,
  });
  expect(request.headers.get('content-length')).toBe(null);
  await expect(readImageForm(request, avatarMaxBytes)).rejects.toSatisfy(
    uploadStatus(413)
  );
});
