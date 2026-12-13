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
import { integer, type Search } from '@/shared/domain/office-search';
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
import { documentListPath, officeDocumentBack } from './document-navigation';
import {
  DataTable,
  Disclosure,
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
const titles: Record<LegalDocumentKind, string> = {
  consent: legalDocuments.consent.title,
  privacy: 'Политика конфиденциальности',
  'review-publication': legalDocuments['review-publication'].title,
};

type DocumentProps = {
  kind?: LegalDocumentKind;
  version?: string;
  search: Search;
};

function documentBackLink(path: string, back?: string) {
  return {
    href: back ?? path,
    label: back?.startsWith('/admin/audit') ? 'К журналу' : 'К редакциям',
  };
}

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
  const commandKey = randomUUID();
  const status = (
    <Status tone={active ? 'good' : restore ? 'neutral' : 'attention'}>
      {revisionStatusLabels[statusKey]}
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
      back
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
  if (publishedAt) {
    return (
      <>
        <div className="office-meta">
          <Link className="office-back" href={backLink.href}>
            <ArrowLeft size={18} aria-hidden />
            {backLink.label}
          </Link>
          {active && status}
          <span>Редакция №{id}</span>
          <time dateTime={publishedAt.toISOString()}>
            {when.format(publishedAt)} МСК
          </time>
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
        description={titles[kind]}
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
          <OfficeMarkdown initial={text} />
        </OfficeDocumentForm>
      </Panel>
      {currentId && (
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
      )}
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
  if (!kind) return <DocumentOverview />;
  const path = documentListPath(kind);
  const back = officeDocumentBack(kind, search.back);
  const backLink = documentBackLink(path, back);
  if (version === 'new') {
    return (
      <>
        <Heading
          title="Новый черновик"
          description={titles[kind]}
          back={backLink}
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
                    back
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
              title={titles[kind]}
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
  draftId,
  listHref,
}: {
  kind: LegalDocumentKind;
  draftId?: number;
  listHref: string;
}) {
  const path = documentListPath(kind);
  return (
    <Heading
      title={titles[kind]}
      back={{ href: '/admin/documents', label: 'К документам' }}
      action={
        <div className="office-revision-actions">
          {draftId !== undefined && (
            <Link
              className="action-button"
              href={officeHref(path + '/' + draftId, { back: listHref })}
            >
              Продолжить черновик №{draftId}
            </Link>
          )}
          <Link
            className={
              draftId === undefined
                ? 'action-button'
                : 'action-button action-secondary'
            }
            href={officeHref(path + '/new', { back: listHref })}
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
        {({ draftId }) => (
          <DocumentRevisionsHeading
            kind={kind}
            draftId={draftId}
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
                    return {
                      key: id,
                      cells: [
                        <Link
                          key="name"
                          className="office-record-link"
                          href={officeHref(path + '/' + id, { back: listHref })}
                        >
                          Редакция №{id}
                        </Link>,
                        <Status
                          key="status"
                          tone={status === 'current' ? 'good' : 'neutral'}
                        >
                          {revisionStatusLabels[status]}
                        </Status>,
                        publishedAt ? (publisher ?? 'Не указан') : '—',
                        publishedAt ? (
                          <time
                            key="published"
                            dateTime={publishedAt.toISOString()}
                          >
                            {when.format(publishedAt)}
                          </time>
                        ) : (
                          '—'
                        ),
                        <time
                          key="last-change"
                          dateTime={lastChange.toISOString()}
                        >
                          {when.format(lastChange)}
                        </time>,
                      ],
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
    label: [
      'Редакция №' + id,
      publishedAt && when.format(publishedAt),
      index === 0 && 'действует',
    ]
      .filter(Boolean)
      .join(' · '),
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
