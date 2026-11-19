import { OfficeMarkdownSkeleton } from '../OfficeMarkdownSkeleton';
import { AsyncRegion } from '@/shared/presentation/components/AsyncRegion';
import { TableSkeleton } from '../office-ui';
import { OfficeFilterForm, OfficeFilterSubmit } from '../OfficeFilterForm';
import { createHash, randomUUID } from 'node:crypto';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { FilePlus2 } from 'lucide-react';
import { LegalDocumentContent } from '@/modules/legal-documents/presentation/widgets/LegalDocumentContent';
import { officeDocumentRows } from '@/modules/legal-documents/application/office-documents';
import { compareMarkdown } from '@/modules/legal-documents/domain/compare-markdown';
import type { LegalDocumentKind } from '@/modules/legal-documents/domain/legal-document-kind';
import {
  integer,
  officeReturnHref,
  type Search,
} from '@/modules/service-account/domain/office-search';
import {
  ActionField as Field,
  HiddenFields as Hidden,
} from '@/shared/presentation/components/forms/ActionForm';
import { OfficeForm } from '../OfficeForm';
import { OfficeMarkdown } from '../OfficeMarkdown';
import { saveDocumentEdit } from './document-actions';
import { publishDocumentPreview } from './publish-document-preview';
import {
  DataTable,
  Empty,
  Heading,
  officeHref,
  Panel,
  Status,
  when,
} from '../office-ui';

const kinds = {
  consent: 'Согласие на обработку персональных данных',
  privacy: 'Политика конфиденциальности',
} as const;

async function DocumentDetails({
  kind,
  version,
  preview = false,
  search,
}: {
  kind?: LegalDocumentKind;
  version?: string;
  preview?: boolean;
  search: Search;
}) {
  if (!kind)
    return (
      <>
        <Heading
          title="Юридические документы"
          description="Подготовка черновиков, публикация и история редакций."
        />
        <div className="office-grid office-grid-two">
          {Object.entries(kinds).map(([key, label]) => (
            <Panel title={label} key={key}>
              <Link
                className="office-text-link"
                href={'/admin/documents/' + key}
              >
                {key === 'consent' ? 'Редакции согласия' : 'Редакции политики'}
              </Link>
            </Panel>
          ))}
        </div>
      </>
    );
  const rows = await officeDocumentRows(kind);
  const path = '/admin/documents/' + kind;
  const auditBack = officeReturnHref(search.back, ['/admin/audit']);
  const current = rows.filter(({ document }) => document.publishedAt);
  const relatedKind = kind === 'consent' ? 'privacy' : 'consent';
  const selected = rows.find(
    ({ document }) => document.id === integer(version)
  );
  if (version && version !== 'new' && !selected) notFound();
  if (selected || version === 'new') {
    const doc = selected?.document;
    if (doc && (preview || doc.publishedAt)) {
      const text = doc.text;
      const restore = Boolean(doc.publishedAt);
      const active = current[0]?.document.id === doc.id;
      const id = doc.id;
      const restoredFrom = current.find(
        ({ document }) =>
          document.id === integer(search.from) && document.id !== id
      );
      const commandKey = randomUUID();
      async function publish() {
        'use server';
        return publishDocumentPreview(kind!, id, text, restore, commandKey);
      }
      return (
        <>
          <Heading
            title={
              preview && !doc.publishedAt
                ? 'Предпросмотр документа'
                : 'Редакция №' + doc.id
            }
            description={kinds[kind]}
            back={{
              href:
                preview && !doc.publishedAt
                  ? officeHref(path + '/' + doc.id, { back: auditBack })
                  : (auditBack ?? path),
              label:
                preview && !doc.publishedAt
                  ? 'К черновику'
                  : auditBack
                    ? 'К журналу'
                    : 'К редакциям',
            }}
          />
          {active && search.documentResult === 'published' && (
            <p className="action-message" role="status">
              Редакция №{id} опубликована.
            </p>
          )}
          {active && search.documentResult === 'restored' && restoredFrom && (
            <p className="action-message" role="status">
              Редакция №{restoredFrom.document.id} восстановлена как редакция №
              {id}.
            </p>
          )}
          <Panel
            title={kinds[kind]}
            action={
              <Status
                tone={
                  active ? 'good' : doc.publishedAt ? 'neutral' : 'attention'
                }
              >
                {active
                  ? 'Действует'
                  : doc.publishedAt
                    ? 'В архиве'
                    : 'Черновик'}
              </Status>
            }
          >
            {doc.publishedAt && (
              <p className="office-meta office-muted">
                <span>{active ? 'Действует с' : 'Опубликована'}</span>
                <time dateTime={doc.publishedAt.toISOString()}>
                  {when.format(doc.publishedAt)}
                </time>
              </p>
            )}
            <article className="document-page office-document-preview">
              <LegalDocumentContent
                markdown={doc.text}
                relatedHref={'/' + relatedKind}
                relatedTitle={kinds[relatedKind]}
              />
            </article>
            {!active && (
              <OfficeForm
                action={publish}
                pendingLabel={
                  restore ? 'Восстанавливаем редакцию…' : 'Публикуем редакцию…'
                }
                submit={
                  restore
                    ? 'Восстановить эту редакцию'
                    : 'Опубликовать редакцию'
                }
                confirmation={
                  restore
                    ? 'Текст этой редакции станет новой публикацией с текущей датой.'
                    : 'На сайте начнёт действовать просмотренный текст.'
                }
              />
            )}
          </Panel>
        </>
      );
    }
    const save = saveDocumentEdit.bind(null, kind, doc?.id, doc?.text);
    const initial = doc?.text ?? current[0]?.document.text ?? '';
    const editorKey = doc
      ? doc.id + ':' + createHash('sha256').update(initial).digest('base64url')
      : 'new';
    return (
      <>
        <Heading
          title={doc ? 'Черновик №' + doc.id : 'Новый черновик'}
          description={kinds[kind]}
          back={{
            href: auditBack ?? path,
            label: auditBack ? 'К журналу' : 'К редакциям',
          }}
          action={
            doc && (
              <Link
                className="action-button action-secondary"
                href={officeHref(path + '/' + doc.id + '/preview', {
                  back: auditBack,
                })}
              >
                Предпросмотр
              </Link>
            )
          }
        />
        {doc && search.documentResult === 'saved' && (
          <p className="action-message" role="status">
            Черновик №{doc.id} сохранён.
          </p>
        )}
        <Panel title="Редактор">
          <OfficeForm
            key={editorKey}
            action={save}
            submit="Сохранить черновик"
            document
          >
            {!doc && <Hidden fields={{ key: randomUUID() }} />}
            <OfficeMarkdown initial={initial} />
          </OfficeForm>
        </Panel>
      </>
    );
  }
  notFound();
}

export function OfficeLegalDocuments(
  props: Parameters<typeof DocumentDetails>[0]
) {
  const { kind, version, search } = props;
  if (kind && version === 'new') {
    const path = '/admin/documents/' + kind;
    const auditBack = officeReturnHref(search.back, ['/admin/audit']);
    return (
      <>
        <Heading
          title="Новый черновик"
          description={kinds[kind]}
          back={{
            href: auditBack ?? path,
            label: auditBack ? 'К журналу' : 'К редакциям',
          }}
        />
        <Panel title="Редактор">
          <AsyncRegion
            value={officeDocumentRows(kind)}
            label="Загружаем текст действующей редакции…"
            fallback={<OfficeMarkdownSkeleton />}
          >
            {(rows) => (
              <OfficeForm
                key="new"
                action={saveDocumentEdit.bind(null, kind, undefined, undefined)}
                submit="Сохранить черновик"
                document
              >
                <Hidden fields={{ key: randomUUID() }} />
                <OfficeMarkdown
                  initial={
                    rows.find(({ document }) => document.publishedAt)?.document
                      .text ?? ''
                  }
                />
              </OfficeForm>
            )}
          </AsyncRegion>
        </Panel>
      </>
    );
  }
  if (!kind || version) return <DocumentDetails {...props} />;
  const path = '/admin/documents/' + kind;
  const rowsPromise = officeDocumentRows(kind);
  return (
    <>
      <Heading
        title={kinds[kind]}
        back={{ href: '/admin/documents', label: 'К документам' }}
        action={
          <Link className="action-button" href={path + '/new'}>
            <FilePlus2 size={19} aria-hidden />
            Новый черновик
          </Link>
        }
      />
      <Panel title="Редакции">
        <AsyncRegion
          value={rowsPromise}
          resetKey={JSON.stringify([kind, search])}
          fallback={
            <TableSkeleton
              columns={[
                'Редакция',
                'Статус',
                'Автор публикации',
                'Дата публикации',
              ]}
            />
          }
        >
          {(rows) => documentListSlots({ kind, search, rows }).versions}
        </AsyncRegion>
      </Panel>
      <AsyncRegion
        value={rowsPromise}
        resetKey={JSON.stringify([kind, search])}
        fallback={null}
      >
        {(rows) => documentListSlots({ kind, search, rows }).comparison}
      </AsyncRegion>
    </>
  );
}
function documentListSlots({
  kind,
  search,
  rows,
}: {
  kind: LegalDocumentKind;
  search: Search;
  rows: Awaited<ReturnType<typeof officeDocumentRows>>;
}) {
  const path = '/admin/documents/' + kind;
  const current = rows.filter(({ document }) => document.publishedAt);
  const from = current.find(
    ({ document }) => document.id === integer(search.from)
  );
  const to = current.find(({ document }) => document.id === integer(search.to));
  const sameRevision = Boolean(
    from && to && from.document.id === to.document.id
  );
  const comparison =
    from && to && !sameRevision
      ? compareMarkdown(from.document.text, to.document.text)
      : [];
  return {
    versions: (
      <>
        {rows.length ? (
          <DataTable
            columns={[
              'Редакция',
              'Статус',
              'Автор публикации',
              'Дата публикации',
            ]}
            rows={rows.map(({ document, publisher }) => ({
              key: document.id,
              cells: [
                <Link
                  key="name"
                  className="office-record-link"
                  href={path + '/' + document.id}
                >
                  Редакция №{document.id}
                </Link>,
                <Status
                  key="status"
                  tone={
                    current[0]?.document.id === document.id ? 'good' : 'neutral'
                  }
                >
                  {current[0]?.document.id === document.id
                    ? 'Действует'
                    : document.publishedAt
                      ? 'В архиве'
                      : 'Черновик'}
                </Status>,
                publisher ?? 'Не указан',
                document.publishedAt
                  ? when.format(document.publishedAt)
                  : 'Ожидает публикации',
              ],
            }))}
          />
        ) : (
          <Empty>Создайте черновик, чтобы начать работу над документом.</Empty>
        )}
      </>
    ),
    comparison: (
      <>
        {current.length > 1 && (
          <Panel title="Сравнить редакции">
            <OfficeFilterForm
              key={JSON.stringify(search)}
              action={path}
              className="office-filters"
            >
              {(
                [
                  [
                    'from',
                    'Было',
                    from?.document.id ?? current[1]?.document.id,
                  ],
                  ['to', 'Стало', to?.document.id ?? current[0]?.document.id],
                ] as const
              ).map(([name, label, initial]) => (
                <Field
                  key={name}
                  name={name}
                  label={label}
                  initial={initial}
                  options={current.map(({ document }) => ({
                    value: document.id,
                    label: [
                      'Редакция №' + document.id,
                      document.publishedAt && when.format(document.publishedAt),
                      document.id === current[0]?.document.id && 'действует',
                    ]
                      .filter(Boolean)
                      .join(' · '),
                  }))}
                  required
                />
              ))}
              <OfficeFilterSubmit pendingLabel="Сравниваем…">
                Сравнить
              </OfficeFilterSubmit>
            </OfficeFilterForm>
            {comparison.some(({ precise }) => !precise) && (
              <p className="office-muted">
                Для крупных правок некоторые строки сгруппированы. Сверьте эти
                участки в редакциях.
              </p>
            )}
            {comparison.length ? (
              <ol
                className="office-stack office-document-diff"
                aria-label="Изменённые участки"
              >
                {comparison.map(
                  ({ beforeLine, afterLine, removed, added }, index) => (
                    <li
                      key={beforeLine + ':' + afterLine + ':' + index}
                      className="office-grid office-grid-two office-compare"
                    >
                      <div data-change="removed">
                        <h3>
                          {removed === null
                            ? 'Удалений нет'
                            : 'Удалено или заменено'}
                        </h3>
                        {removed !== null && <small>Строка {beforeLine}</small>}
                        {removed !== null && (
                          <pre>{removed || 'Пустая строка'}</pre>
                        )}
                      </div>
                      <div data-change="added">
                        <h3>
                          {added === null ? 'Добавлений нет' : 'Добавлено'}
                        </h3>
                        {added !== null && <small>Строка {afterLine}</small>}
                        {added !== null && (
                          <pre>{added || 'Пустая строка'}</pre>
                        )}
                      </div>
                    </li>
                  )
                )}
              </ol>
            ) : (
              from &&
              to && (
                <Empty>
                  {sameRevision
                    ? 'Выберите две разные редакции.'
                    : 'Тексты совпадают.'}
                </Empty>
              )
            )}
          </Panel>
        )}
      </>
    ),
  };
}
