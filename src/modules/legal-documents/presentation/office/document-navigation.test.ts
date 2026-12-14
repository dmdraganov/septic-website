import assert from 'node:assert/strict';
import { test } from 'node:test';
import { officeDocumentBack } from './document-navigation';

test('document previews preserve the originating list, filters and comparison but reject unrelated paths', () => {
  for (const path of [
    '/admin/documents',
    '/admin/documents/privacy?from=2&to=1&page=3#office-results',
    '/admin/audit?page=2',
  ]) {
    assert.equal(officeDocumentBack('privacy', path), path);
  }
  for (const path of [
    '/admin/documents/consent',
    '/admin/documents/privacy/3',
    '/admin/documents/../users',
    'https://example.com',
    '//example.com',
  ]) {
    assert.equal(officeDocumentBack('privacy', path), undefined);
  }
});
