import { OfficeMarkdownSkeleton } from '../OfficeMarkdownSkeleton';
import { AsyncRegion } from '@/shared/presentation/components/AsyncRegion';
import { LinesSkeleton } from '@/shared/presentation/components/DataSkeleton';
import { TableSkeleton } from '../office-ui';
import { OfficeFilterForm, OfficeFilterSubmit } from '../OfficeFilterForm';
import { createHash, randomUUID } from 'node:crypto';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, FilePlus2 } from 'lucide-react';
import { LegalDocumentPage } from '@/modules/legal-documents/presentation/widgets/LegalDocumentPage';
import { officeDocumentRows } from '@/modules/legal-documents/application/office-documents';
import { compareMarkdown } from '@/modules/legal-documents/domain/compare-markdown';
import {
  legalDocuments,
  type LegalDocumentKind,
} from '@/modules/legal-documents/domain/legal-document-kind';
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
import { OfficePublicationBar } from '../OfficePublicationBar';
import { OfficeMarkdown } from '../OfficeMarkdown';
import { saveDocumentEdit } from './document-actions';
import { publishDocument } from './publish-document';
import {
  DataTable,
  Empty,
  Heading,
  officeHref,
  Panel,
  Status,
  when,
} from '../office-ui';

const saveFormId = 'office-publication-save-document';
const titles: Record<LegalDocumentKind, string> = {
  consent: legalDocuments.consent.title,
  privacy: 'Политика конфиденциальности',
  'review-publication': legalDocuments['review-publication'].title,
};

type DocumentProps = {
  kind?: LegalDocumentKind;
  version?: string;
  preview?: boolean;
  search: Search;
};

function DocumentOverview() {
  return (
    <>
      <Heading
        title="Юридические документы"
        description="Подготовка черновиков, публикация и история редакций."
      />
      <div className="office-grid office-grid-two">
        {Object.entries(titles).map(([key, title]) => (
          <Panel title={title} key={key}>
            <Link className="office-text-link" href={'/admin/documents/' + key}>
              Редакции документа
            </Link>
          </Panel>
        ))}
      </div>
    </>
  );
}

function DocumentDetails({
  kind,
  version,
  preview = false,
  search,
  rows,
}: Omit<DocumentProps, 'kind' | 'version'> & {
  kind: LegalDocumentKind;
  version: number;
  rows: Awaited<ReturnType<typeof officeDocumentRows>>;
}) {
  const path = '/admin/documents/' + kind;
  const auditBack = officeReturnHref(search.back, ['/admin/audit']);
  const current = rows.filter(({ document }) => document.publishedAt);
  const doc = rows.find(({ document }) => document.id === version)?.document;
  if (!doc) notFound();

  const { id, text, publishedAt } = doc;
  const editorHref = officeHref(path + '/' + id, { back: auditBack });
  const listHref = auditBack ?? path;
  const listLabel = auditBack ? 'К журналу' : 'К редакциям';
  const restore = Boolean(publishedAt);
  const active = current[0]?.document.id === id;
  const commandKey = randomUUID();
  const status = (
    <Status tone={active ? 'good' : restore ? 'neutral' : 'attention'}>
      {active ? 'Действует' : restore ? 'В архиве' : 'Черновик'}
    </Status>
  );

  async function publish() {
    'use server';
    return publishDocument(kind, id, text, restore, commandKey, auditBack);
  }

  const publication = {
    action: publish,
    submit: restore ? 'Восстановить редакцию' : 'Опубликовать',
    pendingLabel: restore ? 'Восстанавливаем…' : 'Публикуем…',
    confirmation: restore
      ? 'Текст этой редакции станет новой публикацией с текущей датой.'
      : 'Сохранённый текст черновика начнёт действовать на сайте.',
  };

  if (preview || publishedAt) {
    const restoredFrom = current.find(
      ({ document }) =>
        document.id === integer(search.from) && document.id !== id
    );
    return (
      <>
        <div className="office-meta">
          <Link className="office-back" href={restore ? listHref : editorHref}>
            <ArrowLeft size={18} aria-hidden />
            {restore ? listLabel : 'К редактированию'}
          </Link>
          {active && status}
          <span>
            {restore ? 'Редакция №' + id : 'Предпросмотр черновика №' + id}
          </span>
          {publishedAt && (
            <time dateTime={publishedAt.toISOString()}>
              {when.format(publishedAt)} МСК
            </time>
          )}
        </div>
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
        <div className="office-legal-document">
          <LegalDocumentPage kind={kind} previewText={text} />
        </div>
        {!active && (
          <OfficePublicationBar
            label={restore ? 'Восстановление редакции' : 'Публикация документа'}
            status={status}
            canPublish
            publish={publication}
          />
        )}
      </>
    );
  }

  const editorKey =
    id + ':' + createHash('sha256').update(text).digest('base64url');
  return (
    <>
      <Heading
        title={'Черновик №' + id}
        description={titles[kind]}
        back={{ href: listHref, label: listLabel }}
      />
      <Panel title="Редактор">
        <OfficeForm
          id={saveFormId}
          key={editorKey}
          action={saveDocumentEdit.bind(null, kind, id, text, auditBack)}
          submit="Сохранить черновик"
          externalSubmit
          document
        >
          <OfficeMarkdown initial={text} />
        </OfficeForm>
      </Panel>
      <OfficePublicationBar
        label="Публикация документа"
        status={status}
        canPublish
        saveFormId={saveFormId}
        previewHref={officeHref(path + '/' + id + '/preview', {
          back: auditBack,
        })}
        publish={publication}
        notice={
          search.documentResult === 'saved' ? 'Черновик сохранён.' : undefined
        }
      />
    </>
  );
}

export function OfficeLegalDocuments(props: DocumentProps) {
  const { kind, version, search } = props;
  if (!kind) return <DocumentOverview />;
  if (version === 'new') {
    const path = '/admin/documents/' + kind;
    const auditBack = officeReturnHref(search.back, ['/admin/audit']);
    return (
      <>
        <Heading
          title="Новый черновик"
          description={titles[kind]}
          back={{
            href: auditBack ?? path,
            label: auditBack ? 'К журналу' : 'К редакциям',
          }}
        />
        <AsyncRegion
          value={officeDocumentRows(kind)}
          label="Загружаем текст действующей редакции…"
          fallback={
            <Panel title="Редактор">
              <OfficeMarkdownSkeleton />
            </Panel>
          }
        >
          {(rows) => (
            <>
              <Panel title="Редактор">
                <OfficeForm
                  id={saveFormId}
                  key="new"
                  action={saveDocumentEdit.bind(
                    null,
                    kind,
                    undefined,
                    undefined,
                    auditBack
                  )}
                  submit="Сохранить черновик"
                  externalSubmit
                  document
                >
                  <Hidden fields={{ key: randomUUID() }} />
                  <OfficeMarkdown
                    initial={
                      rows.find(({ document }) => document.publishedAt)
                        ?.document.text ?? ''
                    }
                  />
                </OfficeForm>
              </Panel>
              <OfficePublicationBar
                label="Сохранение документа"
                status={<Status>Новый черновик</Status>}
                canPublish={false}
                needsInitialSave
                saveFormId={saveFormId}
              />
            </>
          )}
        </AsyncRegion>
      </>
    );
  }
  const path = '/admin/documents/' + kind;
  if (version) {
    const id = integer(version);
    if (!id) notFound();
    const auditBack = officeReturnHref(search.back, ['/admin/audit']);
    return (
      <AsyncRegion
        value={officeDocumentRows(kind)}
        fallback={
          <>
            <Heading
              title={titles[kind]}
              description={'Редакция №' + id}
              back={{
                href: auditBack ?? path,
                label: auditBack ? 'К журналу' : 'К редакциям',
              }}
            />
            <LinesSkeleton lines={6} />
          </>
        }
      >
        {(rows) => (
          <DocumentDetails {...props} kind={kind} version={id} rows={rows} />
        )}
      </AsyncRegion>
    );
  }
  const rowsPromise = officeDocumentRows(kind);
  return (
    <>
      <Heading
        title={titles[kind]}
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
