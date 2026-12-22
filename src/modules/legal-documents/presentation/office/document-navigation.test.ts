import { expect, test } from 'vitest';
import { officeDocumentBack } from './document-navigation';

test('document previews preserve the originating list, filters and comparison but reject unrelated paths', () => {
  for (const path of [
    '/admin/documents',
    '/admin/documents/privacy?from=2&to=1&page=3#office-results',
    '/admin/audit?page=2',
  ]) {
    expect(officeDocumentBack('privacy', path)).toBe(path);
  }
  for (const path of [
    '/admin/documents/consent',
    '/admin/documents/privacy/3',
    '/admin/documents/../users',
    'https://example.com',
    '//example.com',
  ]) {
    expect(officeDocumentBack('privacy', path)).toBe(undefined);
  }
});
