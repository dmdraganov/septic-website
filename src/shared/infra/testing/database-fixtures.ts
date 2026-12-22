import type { consentDocumentsTable, usersTable } from '../db/schema';

const publishedAt = new Date('2026-10-24T00:00:00Z');

export function consentDocument(
  id: number
): typeof consentDocumentsTable.$inferSelect {
  return {
    id,
    text: 'Условия обработки данных',
    createdAt: publishedAt,
    updatedAt: null,
    publishedAt,
    publisherId: null,
  };
}

export function signedInUser(id: number): typeof usersTable.$inferSelect {
  return {
    id,
    authVersion: 1,
    avatarPath: null,
    name: 'Анна',
    surname: null,
    patronymic: null,
    email: 'customer@example.test',
    phone: '+79991234567',
    emailVerifiedAt: publishedAt,
    passwordHash: 'unused',
    roleId: 1,
    consentDocumentId: null,
    createdAt: publishedAt,
    updatedAt: null,
  };
}
