import { OfficeMarkdownSkeleton } from '@/modules/service-account/presentation/office/OfficeMarkdownSkeleton';
import { AsyncRegion } from '@/shared/presentation/components/AsyncRegion';
import { OfficeRegionLoading } from '@/modules/service-account/presentation/office/OfficeSkeletons';
import { OfficeFilterBar } from '@/modules/service-account/presentation/office/OfficeFilterBar';
import {
  OfficeResults,
  officeResultsId,
  officeResultsKey,
} from '@/modules/service-account/presentation/office/OfficeResults';
import {
  OfficeFilterForm,
  OfficeFilterSubmit,
} from '@/modules/service-account/presentation/office/OfficeFilterForm';
import { createHash, randomUUID } from 'node:crypto';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { FilePlus2 } from 'lucide-react';
import { DocumentText } from '../widgets/LegalDocumentContent';
import { DocumentDiff } from './DocumentDiff';
import { DocumentEditor } from './DocumentEditor';
import { documentPublication } from './document-publication';
import styles from './documents.module.css';
import {
  compareOfficeDraft,
  compareOfficeDocumentRevisions,
  getOfficeDocumentSource,
  listOfficeDocumentSummaries,
  getOfficeDocumentRevision,
  listOfficeDocumentRevisions,
} from '@/modules/legal-documents/application/office-documents';
import {
  legalDocuments,
  type LegalDocumentKind,
} from '@/modules/legal-documents/domain/legal-document-kind';
import { integer, type Search } from '@/shared/domain/office-search';
import {
  ActionField as Field,
  HiddenFields as Hidden,
} from '@/shared/presentation/components/forms/ActionForm';
import { OfficeActionForm } from '@/shared/presentation/components/forms/OfficeActionForm';
import { OfficeDocumentForm } from './OfficeDocumentForm';
import { OfficePublicationBar } from '@/modules/service-account/presentation/office/OfficePublicationBar';
import { deleteDocumentDraft, saveDocumentEdit } from './document-actions';
import { documentListPath, officeDocumentBack } from './document-navigation';
import { OfficeSummary } from '@/modules/service-account/presentation/office/OfficeSummary';
import { OfficeRecordCard } from '@/modules/service-account/presentation/office/components/OfficeRecordCard';
import {
  DataTable,
  Empty,
  Heading,
  officeHref,
  officeTableSort,
  Panel,
  Status,
  TableSkeleton,
  when,
} from '@/modules/service-account/presentation/office/office-ui';

const saveFormId = 'office-publication-save-document';
const revisionColumns = [
  'Редакция',
  'Статус',
  'Автор публикации',
  'Дата публикации',
  'Последнее изменение',
];
const revisionTable = {
  cardLayout: 'standard' as const,
  columns: revisionColumns,
  columnWidths: [21, 15, 21, 21, 22],
};
const revisionStatusLabels = {
  current: 'Действует',
  archived: 'В архиве',
  draft: 'Черновик',
};
const revisionStatusOptions = [
  { value: '', label: 'Все статусы' },
  ...Object.entries(revisionStatusLabels).map(([value, label]) => ({
    value,
    label,
  })),
];

type DocumentProps = {
  kind?: LegalDocumentKind;
  version?: string;
  search: Search;
};

function documentBackLink(path: string, back?: string) {
  return {
    href: back ?? path,
    label: back?.startsWith('/admin/audit')
      ? 'К журналу'
      : back === '/admin/documents'
        ? 'К документам'
        : 'К редакциям',
  };
}

function DraftActions({
  kind,
  drafts,
  back,
  overview = false,
}: {
  kind: LegalDocumentKind;
  drafts: number[];
  back: string;
  overview?: boolean;
}) {
  const path = documentListPath(kind);
  const link = (id: number) => (
    <Link
      key={id}
      className={drafts.length === 1 ? 'action-button' : 'office-text-link'}
      href={officeHref(`${path}/${id}`, { back })}
    >
      Продолжить №{id}
    </Link>
  );
  return (
    <div className={styles.actions}>
      {drafts.length === 1 ? (
        link(drafts[0])
      ) : drafts.length > 1 ? (
        <details>
          <OfficeSummary className="action-button">
            Выбрать черновик
          </OfficeSummary>
          <div className={styles.choices}>{drafts.map(link)}</div>
        </details>
      ) : null}
      {(!overview || !drafts.length) && (
        <Link
          className={
            drafts.length ? 'action-button action-secondary' : 'action-button'
          }
          href={officeHref(`${path}/new`, { back })}
        >
          <FilePlus2 size={19} aria-hidden />
          Создать черновик
        </Link>
      )}
      {overview && (
        <Link className="office-text-link" href={path}>
          История
        </Link>
      )}
    </div>
  );
}

function DocumentOverview({ deleted }: { deleted: boolean }) {
  return (
    <>
      <Heading
        title="Юридические документы"
        description="Подготовка черновиков, публикация и история редакций."
      />
      {deleted && (
        <p className="action-message" role="status">
          Черновик удалён.
        </p>
      )}
      <AsyncRegion
        value={listOfficeDocumentSummaries()}
        fallback={
          <OfficeRegionLoading>Загружаем документы…</OfficeRegionLoading>
        }
      >
        {(rows) => (
          <div className={styles.overview}>
            {rows.map(({ kind, current, drafts }) => (
              <section className={styles.row} key={kind}>
                <div>
                  <h2>{legalDocuments[kind].title}</h2>
                  <div className="office-meta">
                    {current?.publishedAt ? (
                      <Link
                        className="office-text-link"
                        href={officeHref(
                          `${documentListPath(kind)}/${current.id}`,
                          { back: '/admin/documents' }
                        )}
                      >
                        Действует №{current.id} от{' '}
                        {when.format(current.publishedAt)}
                      </Link>
                    ) : (
                      <span>Пока не опубликован</span>
                    )}
                    <span>Черновики: {drafts.length}</span>
                  </div>
                </div>
                <DraftActions
                  kind={kind}
                  drafts={drafts}
                  back="/admin/documents"
                  overview
                />
              </section>
            ))}
          </div>
        )}
      </AsyncRegion>
    </>
  );
}

function DocumentDetails({
  kind,
  search,
  revision,
}: Omit<DocumentProps, 'kind' | 'version'> & {
  kind: LegalDocumentKind;
  revision: NonNullable<Awaited<ReturnType<typeof getOfficeDocumentRevision>>>;
}) {
  const path = documentListPath(kind);
  const back = officeDocumentBack(kind, search.back);

  const { id, text, publishedAt, currentId, restoredFromId } = revision;
  const backLink = documentBackLink(path, back);
  const restore = Boolean(publishedAt);
  const active = currentId === id;
  const statusKey = active ? 'current' : restore ? 'archived' : 'draft';
  const status = (
    <Status tone={active ? 'good' : restore ? 'neutral' : 'attention'}>
      {revisionStatusLabels[statusKey]}
    </Status>
  );

  const publication = documentPublication(kind, revision, back);
  if (publishedAt) {
    return (
      <>
        <Heading title={legalDocuments[kind].title} back={backLink} />
        <div className="office-meta">
          {backLink.label !== 'К редакциям' && (
            <Link className="office-text-link" href={path}>
              К редакциям
            </Link>
          )}
          {status}
          <span>Редакция №{id}</span>
          <time dateTime={publishedAt.toISOString()}>
            {when.format(publishedAt)} МСК
          </time>
          <span>Автор публикации: {revision.publisher ?? 'Не указан'}</span>
        </div>
        {!active && (
          <p>
            При восстановлении появится новая публикация. Прежние ссылки
            сохранятся.
          </p>
        )}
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
        <article
          className={`office-legal-document ${styles.reading}`}
          data-legal-document
        >
          <DocumentText markdown={text} />
        </article>
        {!active && (
          <OfficePublicationBar
            label="Восстановление редакции"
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
    return deleteDocumentDraft(kind, id, text, back);
  }

  const editorKey =
    id + ':' + createHash('sha256').update(text).digest('base64url');
  return (
    <>
      <Heading
        title={'Черновик №' + id}
        description={legalDocuments[kind].title}
        back={backLink}
      />
      <Panel title="Редактор">
        <OfficeDocumentForm
          id={saveFormId}
          key={editorKey}
          action={saveDocumentEdit.bind(null, kind, id, text, back)}
          submit="Сохранить черновик"
          externalSubmit
        >
          <DocumentEditor
            initial={text}
            savedLabel={
              currentId
                ? `Черновик №${id} и действующая №${currentId}`
                : undefined
            }
            saved={
              currentId ? (
                <AsyncRegion
                  value={compareOfficeDraft(kind, currentId, text)}
                  errorFallback={<DocumentDiff comparison={undefined} />}
                  fallback={
                    <OfficeRegionLoading>
                      Сравниваем редакции…
                    </OfficeRegionLoading>
                  }
                >
                  {(comparison) => <DocumentDiff comparison={comparison} />}
                </AsyncRegion>
              ) : (
                <p>Нет действующей редакции</p>
              )
            }
          />
        </OfficeDocumentForm>
      </Panel>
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
        previewHref={officeHref(path + '/' + id + '/preview', { back })}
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
  if (!kind)
    return <DocumentOverview deleted={search.documentResult === 'deleted'} />;
  const path = documentListPath(kind);
  const back = officeDocumentBack(kind, search.back);
  const backLink = documentBackLink(path, back);
  if (version === 'new') {
    return (
      <>
        <Heading
          title="Новый черновик"
          description={legalDocuments[kind].title}
          back={backLink}
        />
        <AsyncRegion
          value={getOfficeDocumentSource(kind)}
          label="Загружаем текст действующей редакции…"
          fallback={
            <Panel title="Редактор">
              <OfficeMarkdownSkeleton />
            </Panel>
          }
        >
          {({ id, text }) => (
            <>
              <Panel title="Редактор">
                <p>
                  {id
                    ? `Копия действующей редакции №${id}. Изменения других черновиков не включены.`
                    : 'Новый пустой документ'}{' '}
                  <Link
                    className="office-text-link"
                    href={officeHref(path, { revisionStatus: 'draft' })}
                  >
                    К существующим черновикам
                  </Link>
                </p>
                <OfficeDocumentForm
                  id={saveFormId}
                  key="new"
                  action={saveDocumentEdit.bind(
                    null,
                    kind,
                    undefined,
                    undefined,
                    back
                  )}
                  submit="Сохранить черновик"
                  externalSubmit
                >
                  <Hidden fields={{ key: randomUUID() }} />
                  <DocumentEditor initial={text} />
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
  if (version) {
    const id = integer(version);
    if (!id) notFound();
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
              title={legalDocuments[kind].title}
              description={'Редакция №' + id}
              back={backLink}
            />
            <OfficeRegionLoading>Загружаем редакцию…</OfficeRegionLoading>
          </>
        }
      >
        {(revision) => {
          if (!revision) notFound();
          return (
            <DocumentDetails kind={kind} search={search} revision={revision} />
          );
        }}
      </AsyncRegion>
    );
  }
  return <DocumentRevisions kind={kind} search={search} />;
}
type RevisionList = Awaited<ReturnType<typeof listOfficeDocumentRevisions>>;

function DocumentRevisionsHeading({
  kind,
  drafts,
  listHref,
}: {
  kind: LegalDocumentKind;
  drafts?: number[];
  listHref: string;
}) {
  return (
    <div className={styles.history}>
      <Heading
        title={legalDocuments[kind].title}
        back={{ href: '/admin/documents', label: 'К документам' }}
        action={
          drafts && <DraftActions kind={kind} drafts={drafts} back={listHref} />
        }
      />
    </div>
  );
}

function DocumentRevisions({
  kind,
  search: { documentResult, ...search },
}: {
  kind: LegalDocumentKind;
  search: Search;
}) {
  const path = documentListPath(kind);
  const { from, to, ...listSearch } = search;
  const listPromise = listOfficeDocumentRevisions(kind, listSearch);
  const listHref = officeHref(path, search);
  const context = from === to ? {} : { from, to };
  const sorting = officeTableSort(path, search, [
    {
      column: 'Дата публикации',
      value: '',
      label: 'По публикации: сначала новые',
      direction: 'descending',
    },
    {
      column: 'Дата публикации',
      value: 'oldest',
      label: 'По публикации: сначала старые',
      direction: 'ascending',
    },
    {
      column: 'Последнее изменение',
      value: 'changed-desc',
      label: 'По изменению: сначала новые',
      direction: 'descending',
    },
    {
      column: 'Последнее изменение',
      value: 'changed-asc',
      label: 'По изменению: сначала старые',
      direction: 'ascending',
    },
  ]);
  const table = { ...revisionTable, sortColumns: sorting.columns };

  return (
    <>
      <AsyncRegion
        value={listPromise}
        label={null}
        errorFallback={null}
        fallback={<DocumentRevisionsHeading kind={kind} listHref={listHref} />}
      >
        {({ drafts }) => (
          <DocumentRevisionsHeading
            kind={kind}
            drafts={drafts}
            listHref={listHref}
          />
        )}
      </AsyncRegion>
      {documentResult === 'deleted' && (
        <p className="action-message" role="status">
          Черновик удалён.
        </p>
      )}
      <OfficeFilterBar
        action={path}
        label="Фильтры редакций"
        search={search}
        context={context}
        reset={context}
        sort={sorting.options}
        sortInTable="standard"
        filters={[
          {
            name: 'revisionStatus',
            label: 'Статус',
            value: revisionStatusOptions.find(
              ({ value }) => value === search.revisionStatus
            )?.label,
          },
        ]}
        advanced={
          <Field
            name="revisionStatus"
            label="Статус"
            initial={search.revisionStatus}
            options={revisionStatusOptions}
          />
        }
      />
      <Panel title="Редакции" id={officeResultsId}>
        <AsyncRegion
          value={listPromise}
          resetKey={kind + ':' + officeResultsKey(listSearch)}
          fallback={<TableSkeleton {...table} />}
        >
          {(list) => (
            <OfficeResults path={path} search={search} pagination={list}>
              {list.rows.length ? (
                <DataTable
                  {...table}
                  rows={list.rows.map(({ document, lastChange, publisher }) => {
                    const { id, publishedAt } = document;
                    const status =
                      list.currentId === id
                        ? 'current'
                        : publishedAt
                          ? 'archived'
                          : 'draft';
                    const title = (
                      <Link
                        className="office-record-link"
                        href={officeHref(path + '/' + id, {
                          back: `${listHref}#revision-${id}`,
                        })}
                      >
                        Редакция №{id}
                      </Link>
                    );
                    const badge = (
                      <Status
                        tone={
                          status === 'current'
                            ? 'good'
                            : status === 'draft'
                              ? 'attention'
                              : 'neutral'
                        }
                      >
                        {revisionStatusLabels[status]}
                      </Status>
                    );
                    const publicationAuthor = publishedAt
                      ? (publisher ?? 'Не указан')
                      : '—';
                    const publicationTime = publishedAt ? (
                      <time dateTime={publishedAt.toISOString()}>
                        {when.format(publishedAt)}
                      </time>
                    ) : (
                      '—'
                    );
                    const changeTime = (
                      <time dateTime={lastChange.toISOString()}>
                        {when.format(lastChange)}
                      </time>
                    );
                    return {
                      key: id,
                      id: `revision-${id}`,
                      cells: [
                        title,
                        badge,
                        publicationAuthor,
                        publicationTime,
                        changeTime,
                      ],
                      card: (
                        <OfficeRecordCard
                          title={title}
                          status={badge}
                          facts={[
                            { label: 'Последнее изменение', value: changeTime },
                            ...(publishedAt
                              ? [
                                  {
                                    label: 'Дата публикации',
                                    value: publicationTime,
                                  },
                                  {
                                    label: 'Автор публикации',
                                    value: publicationAuthor,
                                  },
                                ]
                              : []),
                          ]}
                        />
                      ),
                    };
                  })}
                />
              ) : (
                <Empty>
                  {search.revisionStatus
                    ? 'Редакции с таким статусом не найдены.'
                    : 'Создайте черновик, чтобы начать работу над документом.'}
                </Empty>
              )}
            </OfficeResults>
          )}
        </AsyncRegion>
      </Panel>
      <AsyncRegion
        value={listPromise}
        label={null}
        fallback={null}
        errorFallback={null}
      >
        {({ published }) =>
          published.length > 1 && (
            <DocumentComparison
              kind={kind}
              search={search}
              published={published}
            />
          )
        }
      </AsyncRegion>
    </>
  );
}

function DocumentComparison({
  kind,
  search: { from: rawFrom, to: rawTo, ...listSearch },
  published,
}: {
  kind: LegalDocumentKind;
  search: Search;
  published: RevisionList['published'];
}) {
  const requestedFrom = integer(rawFrom);
  const requestedTo = integer(rawTo);
  const from = published.find(({ id }) => id === requestedFrom)?.id;
  const to = published.find(({ id }) => id === requestedTo)?.id;
  const options = published.map(({ id, publishedAt }, index) => ({
    value: id,
    label: `${index === 0 ? 'Действующая редакция' : 'Редакция'} №${id}${
      publishedAt ? ` от ${when.format(publishedAt)}` : ''
    }`,
  }));

  return (
    <Panel title="Сравнить редакции">
      <OfficeFilterForm
        key={JSON.stringify([rawFrom, rawTo, listSearch])}
        action={documentListPath(kind)}
        className="office-filters"
      >
        <Hidden fields={listSearch} />
        <Field
          name="from"
          label="Было"
          initial={from ?? published[1]?.id}
          options={options}
          required
        />
        <Field
          name="to"
          label="Стало"
          initial={to ?? published[0]?.id}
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
            errorFallback={<DocumentDiff comparison={undefined} />}
            fallback={
              <OfficeRegionLoading>Сравниваем редакции…</OfficeRegionLoading>
            }
          >
            {(comparison) => (
              <>
                <h3>
                  Редакция №{from} и редакция №{to}
                </h3>
                <DocumentDiff comparison={comparison} />
              </>
            )}
          </AsyncRegion>
        ))}
    </Panel>
  );
}
