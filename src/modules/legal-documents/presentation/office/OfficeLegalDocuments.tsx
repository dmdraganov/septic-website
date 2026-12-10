import { OfficeMarkdownSkeleton } from '@/modules/service-account/presentation/office/OfficeMarkdownSkeleton';
import { AsyncRegion } from '@/shared/presentation/components/AsyncRegion';
import { OfficeRegionLoading } from '@/modules/service-account/presentation/office/OfficeSkeletons';
import { TableSkeleton } from '@/modules/service-account/presentation/office/office-ui';
import {
  OfficeFilterForm,
  OfficeFilterSubmit,
} from '@/modules/service-account/presentation/office/OfficeFilterForm';
import { createHash, randomUUID } from 'node:crypto';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, FilePlus2 } from 'lucide-react';
import { LegalDocumentPage } from '../widgets/LegalDocumentPage';
import {
  compareOfficeDraft,
  compareOfficeDocumentRevisions,
  getCurrentOfficeDocumentText,
  getOfficeDocumentRevision,
  listOfficeDocumentRevisions,
} from '@/modules/legal-documents/application/office-documents';
import {
  legalDocuments,
  type LegalDocumentKind,
} from '@/modules/legal-documents/domain/legal-document-kind';
import {
  integer,
  officeReturnHref,
  type Search,
} from '@/shared/domain/office-search';
import {
  ActionField as Field,
  HiddenFields as Hidden,
} from '@/shared/presentation/components/forms/ActionForm';
import { OfficeActionForm } from '@/shared/presentation/components/forms/OfficeActionForm';
import { OfficeDocumentForm } from './OfficeDocumentForm';
import { OfficePublicationBar } from '@/modules/service-account/presentation/office/OfficePublicationBar';
import { OfficeMarkdown } from '@/modules/service-account/presentation/office/OfficeMarkdown';
import {
  deleteDocumentDraft,
  publishDocument,
  saveDocumentEdit,
} from './document-actions';
import {
  DataTable,
  Disclosure,
  Empty,
  Heading,
  officeHref,
  Panel,
  Status,
  when,
} from '@/modules/service-account/presentation/office/office-ui';

const saveFormId = 'office-publication-save-document';
const revisionColumns = [
  'Редакция',
  'Статус',
  'Автор публикации',
  'Дата публикации',
];
const revisionTable = {
  columns: revisionColumns,
  columnWidths: [27, 21, 26, 26],
};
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
  preview = false,
  search,
  revision,
}: Omit<DocumentProps, 'kind' | 'version'> & {
  kind: LegalDocumentKind;
  revision: NonNullable<Awaited<ReturnType<typeof getOfficeDocumentRevision>>>;
}) {
  const path = '/admin/documents/' + kind;
  const auditBack = officeReturnHref(search.back, ['/admin/audit']);

  const { id, text, publishedAt, currentId, restoredFromId } = revision;
  const editorHref = officeHref(path + '/' + id, { back: auditBack });
  const listHref = auditBack ?? path;
  const listLabel = auditBack ? 'К журналу' : 'К редакциям';
  const restore = Boolean(publishedAt);
  const active = currentId === id;
  const commandKey = randomUUID();
  const status = (
    <Status tone={active ? 'good' : restore ? 'neutral' : 'attention'}>
      {active ? 'Действует' : restore ? 'В архиве' : 'Черновик'}
    </Status>
  );

  async function publish() {
    'use server';
    return publishDocument(
      kind,
      id,
      text,
      restore,
      commandKey,
      currentId,
      auditBack
    );
  }

  const publication = {
    action: publish,
    submit: restore ? 'Восстановить редакцию' : 'Опубликовать',
    pendingLabel: restore ? 'Восстанавливаем…' : 'Публикуем…',
    confirmation: [
      restore
        ? `Текст документа «${titles[kind]}», редакция №${id}, станет новой публикацией с текущей датой.`
        : `Черновик №${id} документа «${titles[kind]}» начнёт действовать на сайте.`,
      currentId
        ? `Действующая редакция №${currentId} будет заменена.`
        : 'Это будет первая публикация документа.',
    ].join(' '),
  };
  const draftComparison =
    !publishedAt && currentId ? (
      <Panel title="Изменения черновика">
        <Disclosure title="Сравнить с действующей редакцией">
          <p className="office-muted">
            Действующая редакция №{currentId} и сохранённый черновик №{id}.
          </p>
          <AsyncRegion
            value={compareOfficeDraft(kind, currentId, text)}
            fallback={
              <OfficeRegionLoading>Сравниваем редакции…</OfficeRegionLoading>
            }
          >
            {(comparison) =>
              comparison ? (
                <DocumentDiff comparison={comparison} />
              ) : (
                <Empty>
                  Обновите страницу, чтобы сверить действующую редакцию.
                </Empty>
              )
            }
          </AsyncRegion>
        </Disclosure>
      </Panel>
    ) : null;

  if (preview || publishedAt) {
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
        {active && restoredFromId && (
          <p className="action-message" role="status">
            Редакция №{restoredFromId} восстановлена как редакция №{id}.
          </p>
        )}
        <div className="office-legal-document">
          <LegalDocumentPage kind={kind} previewText={text} />
        </div>
        {draftComparison}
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

  async function deleteDraft() {
    'use server';
    return deleteDocumentDraft(kind, id, text);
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
        <OfficeDocumentForm
          id={saveFormId}
          key={editorKey}
          action={saveDocumentEdit.bind(null, kind, id, text, auditBack)}
          submit="Сохранить черновик"
          externalSubmit
        >
          <OfficeMarkdown initial={text} />
        </OfficeDocumentForm>
      </Panel>
      {draftComparison}
      <Panel title="Черновик документа">
        <OfficeActionForm
          action={deleteDraft}
          submit="Удалить черновик"
          pendingLabel="Удаляем…"
          destructive
          protectChanges={false}
          snapshotFields={[]}
          confirmation={`Черновик №${id} и несохранённые правки будут удалены. Опубликованные редакции сохранятся.`}
        />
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
          value={getCurrentOfficeDocumentText(kind)}
          label="Загружаем текст действующей редакции…"
          fallback={
            <Panel title="Редактор">
              <OfficeMarkdownSkeleton />
            </Panel>
          }
        >
          {(text) => (
            <>
              <Panel title="Редактор">
                <OfficeDocumentForm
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
                >
                  <Hidden fields={{ key: randomUUID() }} />
                  <OfficeMarkdown initial={text} />
                </OfficeDocumentForm>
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
    const restoredFromId =
      search.documentResult === 'restored'
        ? integer(search.from) || undefined
        : undefined;
    return (
      <AsyncRegion
        value={getOfficeDocumentRevision(kind, id, restoredFromId)}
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
            <OfficeRegionLoading>Загружаем редакцию…</OfficeRegionLoading>
          </>
        }
      >
        {(revision) => {
          if (!revision) notFound();
          return (
            <DocumentDetails
              kind={kind}
              preview={props.preview}
              search={search}
              revision={revision}
            />
          );
        }}
      </AsyncRegion>
    );
  }
  return (
    <AsyncRegion
      value={listOfficeDocumentRevisions(kind)}
      resetKey={JSON.stringify([kind, search])}
      fallback={
        <>
          <DocumentRevisionsHeading kind={kind} />
          <Panel title="Редакции">
            <TableSkeleton {...revisionTable} />
          </Panel>
        </>
      }
    >
      {(rows) => <DocumentRevisions kind={kind} search={search} rows={rows} />}
    </AsyncRegion>
  );
}
type RevisionRows = Awaited<ReturnType<typeof listOfficeDocumentRevisions>>;

function DocumentRevisionsHeading({
  kind,
  draftId,
}: {
  kind: LegalDocumentKind;
  draftId?: number;
}) {
  const path = '/admin/documents/' + kind;
  return (
    <Heading
      title={titles[kind]}
      back={{ href: '/admin/documents', label: 'К документам' }}
      action={
        <div className="office-revision-actions">
          {draftId !== undefined && (
            <Link className="action-button" href={path + '/' + draftId}>
              Продолжить черновик №{draftId}
            </Link>
          )}
          <Link
            className={
              draftId === undefined
                ? 'action-button'
                : 'action-button action-secondary'
            }
            href={path + '/new'}
          >
            <FilePlus2 size={19} aria-hidden />
            Новый черновик
          </Link>
        </div>
      }
    />
  );
}

function DocumentRevisions({
  kind,
  search,
  rows,
}: {
  kind: LegalDocumentKind;
  search: Search;
  rows: RevisionRows;
}) {
  const path = '/admin/documents/' + kind;
  const published = rows.filter(({ document }) => document.publishedAt);
  const currentId = published[0]?.document.id;
  const draft = rows.find(({ document }) => !document.publishedAt)?.document;

  return (
    <>
      <DocumentRevisionsHeading kind={kind} draftId={draft?.id} />
      {search.documentResult === 'deleted' && (
        <p className="action-message" role="status">
          Черновик удалён.
        </p>
      )}
      <Panel title="Редакции">
        {rows.length ? (
          <DataTable
            {...revisionTable}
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
                  tone={currentId === document.id ? 'good' : 'neutral'}
                >
                  {currentId === document.id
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
      </Panel>
      {published.length > 1 && (
        <DocumentComparison kind={kind} search={search} published={published} />
      )}
    </>
  );
}

function DocumentComparison({
  kind,
  search,
  published,
}: {
  kind: LegalDocumentKind;
  search: Search;
  published: RevisionRows;
}) {
  const requestedFrom = integer(search.from);
  const requestedTo = integer(search.to);
  const from = published.find(({ document }) => document.id === requestedFrom)
    ?.document.id;
  const to = published.find(({ document }) => document.id === requestedTo)
    ?.document.id;
  const options = published.map(({ document }, index) => ({
    value: document.id,
    label: [
      'Редакция №' + document.id,
      document.publishedAt && when.format(document.publishedAt),
      index === 0 && 'действует',
    ]
      .filter(Boolean)
      .join(' · '),
  }));

  return (
    <Panel title="Сравнить редакции">
      <OfficeFilterForm
        key={JSON.stringify(search)}
        action={'/admin/documents/' + kind}
        className="office-filters"
      >
        <Field
          name="from"
          label="Было"
          initial={from ?? published[1]?.document.id}
          options={options}
          required
        />
        <Field
          name="to"
          label="Стало"
          initial={to ?? published[0]?.document.id}
          options={options}
          required
        />
        <OfficeFilterSubmit pendingLabel="Сравниваем…">
          Сравнить
        </OfficeFilterSubmit>
      </OfficeFilterForm>
      {from &&
        to &&
        (from === to ? (
          <Empty>Выберите две разные редакции.</Empty>
        ) : (
          <AsyncRegion
            value={compareOfficeDocumentRevisions(kind, from, to)}
            fallback={
              <OfficeRegionLoading>Сравниваем редакции…</OfficeRegionLoading>
            }
          >
            {(comparison) =>
              comparison && <DocumentDiff comparison={comparison} />
            }
          </AsyncRegion>
        ))}
    </Panel>
  );
}

function DocumentDiff({
  comparison,
}: {
  comparison: NonNullable<
    Awaited<ReturnType<typeof compareOfficeDocumentRevisions>>
  >;
}) {
  return (
    <>
      {comparison.some(({ precise }) => !precise) && (
        <p className="office-muted">
          Для крупных правок некоторые строки сгруппированы. Сверьте эти участки
          в редакциях.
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
                    {removed === null ? 'Удалений нет' : 'Удалено или заменено'}
                  </h3>
                  {removed !== null && <small>Строка {beforeLine}</small>}
                  {removed !== null && <pre>{removed || 'Пустая строка'}</pre>}
                </div>
                <div data-change="added">
                  <h3>{added === null ? 'Добавлений нет' : 'Добавлено'}</h3>
                  {added !== null && <small>Строка {afterLine}</small>}
                  {added !== null && <pre>{added || 'Пустая строка'}</pre>}
                </div>
              </li>
            )
          )}
        </ol>
      ) : (
        <Empty>Тексты совпадают.</Empty>
      )}
    </>
  );
}
