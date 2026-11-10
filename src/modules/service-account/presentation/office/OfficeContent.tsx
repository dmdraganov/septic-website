import { randomUUID } from 'node:crypto';
import Link from 'next/link';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { FilePlus2, PackagePlus } from 'lucide-react';
import { LegalDocumentContent } from '@/modules/legal-documents/presentation/widgets/LegalDocumentContent';
import { officeDocumentRows } from '@/modules/legal-documents/application/office-documents';
import { compareMarkdown } from '@/modules/legal-documents/domain/compare-markdown';
import type { LegalDocumentKind } from '@/modules/legal-documents/domain/legal-document-kind';
import {
  officeProduct,
  officeProducts,
  productPreviewSignature,
} from '@/modules/products/application/management/office-catalog';
import { integer, value, type Search } from '../../infra/office-queries';
import { Field, Hidden, OfficeForm } from './OfficeForm';
import { OfficeImageUpload } from './OfficeImageUpload';
import { OfficeMarkdown } from './OfficeMarkdown';
import { productAction, saveDocumentEdit } from './office-actions';
import {
  publishDocumentPreview,
  publishProductPreview,
} from './preview-actions';
import {
  DataTable,
  Disclosure,
  Empty,
  Heading,
  money,
  Panel,
  Status,
  when,
} from './office-ui';

const numbers = [
  ['heightMm', 'Высота, мм'],
  ['widthMm', 'Ширина, мм'],
  ['lengthMm', 'Длина, мм'],
  ['usersMin', 'Мин. пользователей'],
  ['usersMax', 'Макс. пользователей'],
  ['weightKg', 'Масса, кг'],
  ['performanceM3PerDay', 'Производительность, м³/сутки'],
  ['peakFlowL', 'Залповый сброс, л'],
  ['energyConsumptionKwtPerDay', 'Энергопотребление, кВт·ч/сутки'],
  ['depthInflowCm', 'Глубина подвода, см'],
] as const;
const kinds = {
  consent: 'Согласие на обработку персональных данных',
  privacy: 'Политика конфиденциальности',
} as const;

export async function OfficeCatalog() {
  const rows = await officeProducts();
  return (
    <>
      <Heading
        title="Каталог"
        description="Карточки септиков, фотографии и публикация на сайте."
        action={
          <Link className="office-button" href="/admin/catalog/new">
            <PackagePlus size={19} aria-hidden />
            Новая модель
          </Link>
        }
      />
      <Panel title="Модели">
        {rows.length ? (
          <DataTable
            columns={['Модель', 'Цена на сайте', 'Публикация', 'Черновик']}
            rows={rows.map(({ product, draft }) => ({
              key: product.id,
              cells: [
                <Link
                  key="name"
                  className="office-record-link"
                  href={'/admin/catalog/' + product.id}
                >
                  {product.name}
                </Link>,
                product.publishedAt
                  ? money.format(Number(product.price))
                  : 'Пока нет',
                <Status
                  key="status"
                  tone={
                    product.publishedAt && !product.deletedAt
                      ? 'good'
                      : 'neutral'
                  }
                >
                  {product.deletedAt
                    ? 'Архив'
                    : product.publishedAt
                      ? 'Опубликована'
                      : 'Не опубликована'}
                </Status>,
                draft ? 'Есть изменения' : 'Нет',
              ],
            }))}
          />
        ) : (
          <Empty>
            Добавьте первую модель, чтобы подготовить карточку для сайта.
          </Empty>
        )}
      </Panel>
    </>
  );
}

export async function OfficeProduct({
  id,
  preview = false,
}: {
  id?: number;
  preview?: boolean;
}) {
  const current = id ? await officeProduct(id) : null;
  if (id && !current) notFound();
  const data = current?.data;
  const path = id ? '/admin/catalog/' + id : '/admin/catalog/new';
  if (preview && current && id) {
    const expectedVersion = current.version;
    const fingerprint = productPreviewSignature(current);
    async function publish() {
      'use server';
      return publishProductPreview(id!, expectedVersion, fingerprint);
    }
    return (
      <>
        <Heading
          title="Предпросмотр модели"
          description="Проверьте карточку, цену и фотографии перед публикацией."
          back={{ href: path, label: 'К карточке модели' }}
        />
        <Panel
          title={data!.name}
          action={<Status tone="attention">Черновик</Status>}
        >
          <div className="office-grid office-grid-two">
            <div className="office-preview-images">
              {current.images.length ? (
                current.images.map((image) => (
                  <Image
                    key={image.path}
                    src={
                      image.path.startsWith('/media/')
                        ? '/api/admin' + image.path
                        : image.path
                    }
                    alt={image.alt ?? data!.name}
                    width={640}
                    height={480}
                    unoptimized
                  />
                ))
              ) : (
                <Empty>Фото готовится</Empty>
              )}
            </div>
            <div>
              <p className="office-preview-price">
                {money.format(Number(data!.price))}
              </p>
              {data!.summary && <p>{data!.summary}</p>}
              {data!.description && (
                <p className="office-pre-wrap">{data!.description}</p>
              )}
              <dl className="office-definition">
                {numbers.map(([field, label]) => (
                  <div key={field}>
                    <dt>{label}</dt>
                    <dd>{data![field]}</dd>
                  </div>
                ))}
                <div>
                  <dt>Отвод воды</dt>
                  <dd>
                    {data!.dischargeType === 'forced'
                      ? 'Принудительный'
                      : 'Самотечный'}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
          {current.draft && (
            <OfficeForm
              action={publish}
              submit="Опубликовать модель"
              confirmation={
                current.product.deletedAt
                  ? 'Версия сохранится. Модель останется в архиве.'
                  : 'На сайте появится эта версия карточки и галереи.'
              }
            />
          )}
        </Panel>
      </>
    );
  }
  return (
    <>
      <Heading
        title={data?.name ?? 'Новая модель'}
        description={
          current?.draft
            ? 'Черновик карточки'
            : 'Характеристики и цена для каталога'
        }
        back={{ href: '/admin/catalog', label: 'К каталогу' }}
        action={
          current?.draft && (
            <Link
              className="office-button office-secondary"
              href={path + '/preview'}
            >
              Предпросмотр
            </Link>
          )
        }
      />
      <Panel title="Карточка модели">
        <OfficeForm
          action={productAction}
          submit="Сохранить черновик"
          protectChanges
        >
          <Hidden
            fields={{
              operation: 'save',
              id,
              version: current?.version ?? 0,
              key: !id ? randomUUID() : undefined,
            }}
          />
          <div className="office-grid office-grid-two">
            <Field
              name="name"
              label="Название модели"
              initial={data?.name}
              maxLength={65}
              required
            />
            <Field
              name="slug"
              label="Адрес в каталоге"
              initial={data?.slug}
              maxLength={50}
              placeholder="septima-5"
              required
              readOnly={Boolean(id)}
            />
            <Field
              name="price"
              label="Цена, ₽"
              initial={data?.price}
              required
            />
            <Field
              name="dischargeType"
              label="Отвод воды"
              initial={data?.dischargeType}
              options={[
                { value: 'gravity', label: 'Самотечный' },
                { value: 'forced', label: 'Принудительный' },
              ]}
              required
            />
          </div>
          <Field
            name="summary"
            label="Краткое описание"
            initial={data?.summary}
            maxLength={100}
          />
          <Field
            name="description"
            label="Описание"
            type="textarea"
            initial={data?.description}
          />
          <div className="office-grid office-grid-three">
            {numbers.map(([field, label]) => (
              <Field
                key={field}
                name={field}
                label={label}
                initial={data?.[field]}
                type="number"
                min={
                  field === 'energyConsumptionKwtPerDay'
                    ? '0'
                    : field === 'performanceM3PerDay'
                      ? '0.01'
                      : '1'
                }
                step={
                  field === 'performanceM3PerDay' ||
                  field === 'energyConsumptionKwtPerDay'
                    ? '0.01'
                    : '1'
                }
                required
              />
            ))}
          </div>
        </OfficeForm>
      </Panel>
      {current && id && (
        <>
          <Panel
            title="Галерея"
            action={<Status>{current.images.length} фото</Status>}
          >
            {current.images.length ? (
              <ol className="office-gallery">
                {current.images.map((image, index) => (
                  <li key={image.path}>
                    <Image
                      src={
                        image.path.startsWith('/media/')
                          ? '/api/admin' + image.path
                          : image.path
                      }
                      alt={image.alt ?? 'Фото модели'}
                      width={400}
                      height={300}
                      unoptimized
                    />
                    <div>
                      <strong>Фото {index + 1}</strong>
                      {image.alt && <small>{image.alt}</small>}
                    </div>
                    <div className="office-actions">
                      {[
                        ...(index > 0 ? [['up', 'Выше']] : []),
                        ...(index < current.images.length - 1
                          ? [['down', 'Ниже']]
                          : []),
                        ['remove', 'Удалить'],
                      ].map(([operation, label]) => (
                        <OfficeForm
                          key={operation}
                          action={productAction}
                          submit={label}
                          inline
                          secondary
                          confirmation={
                            operation === 'remove'
                              ? 'Фото будет удалено из черновика галереи.'
                              : undefined
                          }
                        >
                          <Hidden
                            fields={{
                              operation,
                              id,
                              index,
                              version: current.version,
                            }}
                          />
                        </OfficeForm>
                      ))}
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <Empty>В галерее пока нет фотографий.</Empty>
            )}
            <Disclosure title="Загрузить фотографию">
              <OfficeImageUpload id={id} />
            </Disclosure>
          </Panel>
          {current.product.publishedAt && (
            <Panel title="Видимость модели">
              <OfficeForm
                action={productAction}
                submit={
                  current.product.deletedAt
                    ? 'Восстановить публикацию'
                    : 'Архивировать модель'
                }
                secondary
                confirmation={
                  current.product.deletedAt
                    ? 'На сайте появится последняя опубликованная версия.'
                    : 'Модель будет скрыта из публичного каталога.'
                }
              >
                <Hidden
                  fields={{
                    operation: current.product.deletedAt
                      ? 'restore'
                      : 'archive',
                    id,
                  }}
                />
              </OfficeForm>
            </Panel>
          )}
        </>
      )}
    </>
  );
}

export async function OfficeDocuments({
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
                Редакции документа
              </Link>
            </Panel>
          ))}
        </div>
      </>
    );
  const rows = await officeDocumentRows(kind);
  const path = '/admin/documents/' + kind;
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
      const id = doc.id;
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
              href: preview && !doc.publishedAt ? path + '/' + doc.id : path,
              label:
                preview && !doc.publishedAt ? 'К черновику' : 'К редакциям',
            }}
          />
          <Panel
            title={kinds[kind]}
            action={
              <Status tone={doc.publishedAt ? 'good' : 'attention'}>
                {doc.publishedAt
                  ? 'Опубликована ' + when.format(doc.publishedAt)
                  : 'Черновик'}
              </Status>
            }
          >
            <article className="document-page office-document-preview">
              <LegalDocumentContent
                markdown={doc.text}
                relatedHref={'/' + relatedKind}
                relatedTitle={kinds[relatedKind]}
              />
            </article>
            <OfficeForm
              action={publish}
              submit={
                restore ? 'Восстановить эту редакцию' : 'Опубликовать редакцию'
              }
              confirmation={
                restore
                  ? 'Текст этой редакции станет новой публикацией с текущей датой.'
                  : 'На сайте начнёт действовать просмотренный текст.'
              }
            />
          </Panel>
        </>
      );
    }
    const save = saveDocumentEdit.bind(null, kind, doc?.id, doc?.text);
    return (
      <>
        <Heading
          title={doc ? 'Черновик №' + doc.id : 'Новый черновик'}
          description={kinds[kind]}
          back={{ href: path, label: 'К редакциям' }}
          action={
            doc && (
              <Link
                className="office-button office-secondary"
                href={path + '/' + doc.id + '/preview'}
              >
                Предпросмотр
              </Link>
            )
          }
        />
        <Panel title="Редактор">
          <OfficeForm action={save} submit="Сохранить черновик" protectChanges>
            {!doc && <Hidden fields={{ key: randomUUID() }} />}
            <OfficeMarkdown
              initial={doc?.text ?? current[0]?.document.text ?? ''}
            />
          </OfficeForm>
        </Panel>
      </>
    );
  }
  const from = current.find(
    ({ document }) => document.id === integer(value(search, 'from'))
  );
  const to = current.find(
    ({ document }) => document.id === integer(value(search, 'to'))
  );
  const comparison =
    from && to ? compareMarkdown(from.document.text, to.document.text) : null;
  return (
    <>
      <Heading
        title={kinds[kind]}
        back={{ href: '/admin/documents', label: 'К документам' }}
        action={
          <Link className="office-button" href={path + '/new'}>
            <FilePlus2 size={19} aria-hidden />
            Новый черновик
          </Link>
        }
      />
      <Panel title="Редакции">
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
      </Panel>
      {current.length > 1 && (
        <Panel title="Сравнить редакции">
          <form action={path} method="get" className="office-filters">
            {(
              [
                ['from', 'Было', from?.document.id ?? current[1]?.document.id],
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
                  label: 'Редакция №' + document.id,
                }))}
                required
              />
            ))}
            <button className="office-button office-secondary">Сравнить</button>
          </form>
          {comparison ? (
            <div className="office-grid office-grid-two office-compare">
              <div>
                <h3>Было, со строки {comparison.startLine}</h3>
                <pre>
                  {comparison.removed.join('\n') || 'Нет удалённых строк'}
                </pre>
              </div>
              <div>
                <h3>Стало, со строки {comparison.startLine}</h3>
                <pre>
                  {comparison.added.join('\n') || 'Нет добавленных строк'}
                </pre>
              </div>
            </div>
          ) : (
            from && to && <Empty>Тексты совпадают.</Empty>
          )}
        </Panel>
      )}
    </>
  );
}
