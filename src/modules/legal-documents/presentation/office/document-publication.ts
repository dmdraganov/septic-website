import { randomUUID } from 'node:crypto';
import {
  legalDocuments,
  type LegalDocumentKind,
} from '../../domain/legal-document-kind';
import { publishDocument } from './document-actions';
import { officeDocumentBack } from './document-navigation';

export function documentPublication(
  kind: LegalDocumentKind,
  {
    id,
    text,
    publishedAt,
    currentId,
  }: {
    id: number;
    text: string;
    publishedAt: Date | null;
    currentId: number | null;
  },
  returnHref?: string
) {
  const restore = publishedAt !== null;
  const key = randomUUID();
  const back = officeDocumentBack(kind, returnHref);
  const title = legalDocuments[kind].title;

  async function action() {
    'use server';
    return publishDocument(kind, id, text, restore, key, currentId, back);
  }

  return {
    action,
    submit: restore ? 'Восстановить редакцию' : 'Опубликовать',
    pendingLabel: restore ? 'Восстанавливаем…' : 'Публикуем…',
    confirmation: [
      restore
        ? `Текст документа «${title}», редакция №${id}, станет новой публикацией с текущей датой. Прежние ссылки сохранятся.`
        : `Черновик №${id} документа «${title}» начнёт действовать на сайте.`,
      currentId === null
        ? 'Это будет первая публикация документа.'
        : `Действующая редакция №${currentId} будет заменена.`,
    ].join(' '),
  };
}
