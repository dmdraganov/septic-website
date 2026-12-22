import { AsyncRegion } from '@/shared/presentation/components/AsyncRegion';
import { FieldSkeleton } from '@/shared/presentation/components/DataSkeleton';
import { OfficeCountSkeleton } from '@/modules/service-account/presentation/office/OfficeSkeletons';
import { OfficeRegionLoading } from '@/modules/service-account/presentation/office/OfficeSkeletons';
import { ProductPageContent } from '../ui/widgets/ProductPageContent';
import { ProductCard } from '../ui/components/ProductCard';
import { SitePreview } from '@/shared/presentation/components/navigation/SiteLink';
import { OfficeForm } from '@/modules/service-account/presentation/office/OfficeForm';
import { OfficeProductAddress } from './OfficeProductAddress';
import {
  OfficeProductChanges,
  ProductPublicationGuard,
  ProductReset,
  ProductVisibilityGuard,
} from './OfficeProductChanges';
import { OfficeProductComparison, specGroups } from './OfficeProductComparison';
import { productPublication } from './product-publication';
import catalogStyles from '../ui/styles/catalog.module.css';
import styles from './product-editor.module.css';
import Link from 'next/link';
import { randomUUID } from 'node:crypto';
import { OfficePreviewLayout } from '@/modules/service-account/presentation/office/layouts/OfficePreviewLayout';
import { mediaFilename } from '@/shared/domain/media/image';
import { notFound } from 'next/navigation';
import { officeReturnHref } from '@/shared/domain/office-search';
import {
  officeProduct,
  productDataSignature,
  productPreviewSignature,
} from '@/modules/products/application/management/office-catalog';
import {
  ActionField as Field,
  HiddenFields as Hidden,
} from '@/shared/presentation/components/forms/ActionForm';
import { OfficeProductForm } from './OfficeProductForm';
import {
  OfficeImageUpload,
  OfficeInitialImageFields,
} from '@/modules/service-account/presentation/office/OfficeImageUpload';
import { OfficeProductGallery } from './OfficeProductGallery';
import { OfficeProductPublication } from './OfficeProductPublication';
import { OfficeProductSaveForm } from './OfficeProductSaveForm';
import { productAction, publishProductDraft } from './product-actions';
import {
  Disclosure,
  Heading,
  officeHref,
  OfficeViewNav,
  Panel,
  Status,
} from '@/modules/service-account/presentation/office/office-ui';
import previewStyles from './product-preview.module.css';

const saveFormId = 'office-publication-save-product';

const uploadFormId = 'office-product-photo';

type ProductSnapshot = NonNullable<Awaited<ReturnType<typeof officeProduct>>>;

type EditorLinks = {
  path: string;
  back: string | undefined;
  catalog: string;
  auditBack: string | undefined;
  previewHref: string;
};

type PreviewView = { view: 'card' } | { view: 'page'; catalogHref: string };

export function OfficeProductEditor({
  id,
  preview,
  backToCatalog,
  result,
}: {
  id?: number;
  preview?: PreviewView;
  backToCatalog?: string;
  result?: string;
}) {
  const path = id ? '/admin/catalog/' + id : '/admin/catalog/new';
  const catalog =
    officeReturnHref(backToCatalog, ['/admin/catalog']) ?? '/admin/catalog';
  const auditBack = officeReturnHref(backToCatalog, ['/admin/audit']);
  const back = auditBack ?? (backToCatalog ? catalog : undefined);
  const links = {
    path,
    back,
    catalog,
    auditBack,
    previewHref: officeHref(path + '/preview', { back }),
  };
  if (!id)
    return <ProductEditor links={links} current={null} result={result} />;

  const render = (current: ProductSnapshot | undefined) =>
    preview ? (
      <ProductPreview current={current} links={links} preview={preview} />
    ) : (
      <ProductEditor links={links} current={current} result={result} id={id} />
    );
  return (
    <AsyncRegion
      value={officeProduct(id).then((product) => {
        if (!product) notFound();
        return product;
      })}
      fallback={render(undefined)}
    >
      {render}
    </AsyncRegion>
  );
}

function editorImages(current: ProductSnapshot) {
  return current.images.map((image) => ({
    ...image,
    path: mediaFilename('products', image.path)
      ? '/api/admin' + image.path
      : image.path,
  }));
}

function productVisibility(current: ProductSnapshot | null) {
  if (!current) return 'new';
  if (current.product.deletedAt) return 'archived';
  return current.product.publishedAt ? 'published' : 'unpublished';
}

function productPublishAction(
  current: ProductSnapshot | null,
  { path, back }: Pick<EditorLinks, 'path' | 'back'>
) {
  const draft = current?.draft
    ? {
        id: current.product.id,
        version: current.version,
        fingerprint: productPreviewSignature(current),
        archived: Boolean(current.product.deletedAt),
      }
    : null;

  return async function publish() {
    'use server';
    if (!draft) {
      return { error: 'Сохраните карточку в черновик перед публикацией.' };
    }
    const result = await publishProductDraft(
      draft.id,
      draft.version,
      draft.fingerprint
    );
    return result.error
      ? result
      : {
          href: officeHref(path, {
            back,
            catalogResult: draft.archived ? 'archive-saved' : 'published',
          }),
        };
  };
}

function publication(
  current: ProductSnapshot | null | undefined,
  links: EditorLinks,
  card = false
) {
  if (!current?.draft) return undefined;
  return productPublication(
    productPublishAction(current, links),
    productVisibility(current),
    current.data.name,
    current.version,
    current.product.officeRevision,
    card
  );
}

function ProductPreview({
  current,
  links,
  preview,
}: {
  current: ProductSnapshot | undefined;
  links: EditorLinks;
  preview: PreviewView;
}) {
  const { path, back, previewHref } = links;
  const publish = publication(current, links, preview.view === 'card');
  let status = 'Загружаем…';
  if (current?.draft)
    status = current.product.deletedAt
      ? 'Черновик в архиве'
      : 'Сохранённый черновик';
  else if (current?.product.deletedAt)
    status = 'Последняя публикация. Модель скрыта с сайта.';
  else if (current?.product.publishedAt) status = 'Опубликованная версия';
  else if (current) status = 'Модель скрыта с сайта.';

  const product = current && {
    ...current.product,
    ...current.data,
    summary: current.data.summary ?? null,
    description: current.data.description ?? null,
    images: editorImages(current),
  };
  return (
    <OfficePreviewLayout
      backHref={officeHref(path, { back })}
      title={
        current ? (
          <span className="inline-meta">
            <span>Предпросмотр</span>
            <span>{current.data.name}</span>
          </span>
        ) : (
          'Предпросмотр модели'
        )
      }
      status={current ? `${status} №${current.version}` : status}
      action={
        publish && (
          <OfficeForm
            key={current?.version}
            {...publish}
            protectChanges={false}
          />
        )
      }
      navigation={
        <OfficeViewNav
          label="Вид предпросмотра модели"
          items={[
            {
              href: officeHref(path + '/preview', {
                back,
                catalogPreview: 'card',
              }),
              label: 'Карточка',
              current: preview.view === 'card',
            },
            {
              href: previewHref,
              label: 'Страница',
              current: preview.view === 'page',
            },
          ]}
        />
      }
    >
      <div className={previewStyles.content}>
        <p className={`caption container ${previewStyles.note}`}>
          Предпросмотр. Отправка заявки и чат отключены.
        </p>
        {!product ? (
          <div className="container">
            <OfficeRegionLoading>Загружаем предпросмотр…</OfficeRegionLoading>
          </div>
        ) : preview.view === 'page' ? (
          <SitePreview>
            <ProductPageContent
              key={current.version}
              product={product}
              catalogHref={preview.catalogHref}
              preview
            />
          </SitePreview>
        ) : (
          <div
            className={`container ${catalogStyles.productGrid} ${previewStyles.card}`}
            data-single-product
          >
            <h1 className="sr-only">Карточка в каталоге</h1>
            <ProductCard
              product={product}
              previewHref={previewHref}
              previewImageSrc={product.images[0]?.path}
            />
            <OfficeProductComparison current={current} card />
          </div>
        )}
      </div>
    </OfficePreviewLayout>
  );
}

function ProductEditor({
  current,
  links,
  result,
  id,
}: {
  current: ProductSnapshot | null | undefined;
  links: EditorLinks;
  result?: string;
  id?: number;
}) {
  const { auditBack, back, catalog, path, previewHref } = links;
  const loading = current === undefined;
  const images = current ? editorImages(current) : [];
  return (
    <OfficeProductChanges>
      <Heading
        title={current?.data.name ?? (id ? 'Модель №' + id : 'Новая модель')}
        back={{
          href: auditBack ?? catalog,
          label: auditBack ? 'К журналу' : 'К каталогу',
        }}
        action={
          current && (
            <Link
              className="office-text-link"
              href={officeHref('/admin/audit', {
                auditEntity: 'product',
                objectId: String(current.product.id),
                back: officeHref(path, { back: auditBack ? undefined : back }),
              })}
            >
              История в журнале
            </Link>
          )
        }
      />
      {!loading && (
        <nav
          aria-label="Разделы карточки модели"
          className="office-product-sections"
        >
          {current?.draft && (
            <a className="office-text-link" href="#product-comparison">
              Сравнение
            </a>
          )}
          <a className="office-text-link" href="#product-details">
            Основные данные
          </a>
          <a className="office-text-link" href="#product-specs">
            Характеристики
          </a>
          <a className="office-text-link" href="#product-gallery">
            Фотографии
          </a>
          {current?.product.publishedAt && (
            <a className="office-text-link" href="#product-visibility">
              Видимость
            </a>
          )}
          {current?.draft && (
            <a className="office-text-link" href="#product-draft">
              Черновик
            </a>
          )}
        </nav>
      )}
      {current?.draft && (
        <Panel id="product-comparison" title="Сводка изменений">
          <OfficeProductComparison current={current} />
        </Panel>
      )}
      <Panel id="product-details" title="Основные данные">
        {loading ? (
          <div className="office-grid office-grid-two">
            <FieldSkeleton label="Название модели" />
            <FieldSkeleton label="Адрес в каталоге" />
            <FieldSkeleton label="Цена, ₽" />
            <FieldSkeleton label="Отвод воды" />
          </div>
        ) : (
          <ProductReset formId={saveFormId}>
            <ProductFields current={current} back={back} />
          </ProductReset>
        )}
      </Panel>
      {current !== null && (
        <Panel
          id="product-gallery"
          title="Фотографии"
          count={loading ? <OfficeCountSkeleton /> : images.length}
        >
          {current ? (
            <ProductPhotos current={current} images={images} />
          ) : (
            <OfficeRegionLoading>Загружаем фотографии…</OfficeRegionLoading>
          )}
        </Panel>
      )}
      {current && (
        <ProductVisibilityAndDraft current={current} catalog={catalog} />
      )}
      {!loading && (
        <ProductPublicationGuard>
          <OfficeProductPublication
            publish={publication(current, links)}
            visibility={productVisibility(current)}
            previewHref={current ? previewHref : undefined}
            saveFormId={saveFormId}
            notice={
              result === 'published'
                ? 'Черновик опубликован на сайте.'
                : result === 'archive-saved'
                  ? 'Версия сохранена. Модель остаётся в архиве.'
                  : result === 'draft-saved'
                    ? 'Черновик сохранён.'
                    : undefined
            }
          />
        </ProductPublicationGuard>
      )}
    </OfficeProductChanges>
  );
}

function ProductFields({
  current,
  back,
}: {
  current: ProductSnapshot | null;
  back?: string;
}) {
  const id = current?.product.id;
  const data = current?.data;
  const SaveForm = id ? OfficeProductForm : OfficeProductSaveForm;
  return (
    <SaveForm
      action={productAction}
      id={saveFormId}
      submit="Сохранить черновик"
      externalSubmit
      protectChanges
      snapshotFields={['version', 'dataSignature']}
    >
      <Hidden
        fields={{
          operation: 'save',
          id,
          version: current?.version ?? 0,
          dataSignature: current
            ? productDataSignature(current.data, current.product.officeRevision)
            : undefined,
          key: !id ? randomUUID() : undefined,
          back,
        }}
      />
      <div className="office-grid office-grid-two">
        <OfficeProductAddress name={data?.name} slug={data?.slug} />
        <Field
          name="price"
          label="Цена, ₽"
          inputMode="decimal"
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
      <div className="office-product-fields">
        <h3>Описание для каталога</h3>
        <Field
          name="summary"
          label="Краткое описание"
          initial={data?.summary}
          maxLength={100}
          hint="На карточке в списке моделей, до 100 символов."
        />
        <Field
          name="description"
          label="Описание"
          type="textarea"
          initial={data?.description}
          hint="На странице модели."
        />
      </div>
      <div id="product-specs" className="office-product-fields">
        <h3>Технические характеристики</h3>
        {specGroups.map(([title, fields]) => (
          <section key={title}>
            <h4>{title}</h4>
            <div className={styles.specs}>
              {fields.map(([field, label]) => (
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
          </section>
        ))}
      </div>
      {!id && (
        <div id="product-gallery" className="office-product-fields">
          <h3>Первая фотография</h3>
          <p>
            Фото станет обложкой модели. Остальные фотографии можно добавить
            после первого сохранения черновика.
          </p>
          <OfficeInitialImageFields />
        </div>
      )}
    </SaveForm>
  );
}

function ProductPhotos({
  current,
  images,
}: {
  current: ProductSnapshot;
  images: ReturnType<typeof editorImages>;
}) {
  const id = current.product.id;
  return (
    <>
      {images.length < 24 ? (
        <Disclosure open={images.length === 0} title="Загрузить фотографию">
          <ProductReset formId={uploadFormId}>
            <OfficeImageUpload id={id} formId={uploadFormId} />
          </ProductReset>
        </Disclosure>
      ) : (
        <p className="office-muted">
          В галерее 24 фотографии. Чтобы добавить новую, удалите одну из
          сохранённых.
        </p>
      )}
      <OfficeProductGallery
        id={id}
        version={current.version}
        images={images}
        action={productAction}
      />
    </>
  );
}

function ProductVisibilityAndDraft({
  current,
  catalog,
}: {
  current: ProductSnapshot;
  catalog: string;
}) {
  const { id, publishedAt, deletedAt, recommended } = current.product;
  const visibility = productVisibility(current);
  const deletionEffect =
    visibility === 'unpublished'
      ? 'Карточка модели и её фотографии будут удалены из каталога админки.'
      : visibility === 'archived'
        ? 'Последняя опубликованная версия останется в архиве.'
        : 'На сайте останется последняя опубликованная версия.';
  return (
    <>
      {publishedAt && (
        <Panel
          id="product-visibility"
          title={
            <span className={styles.visibilityTitle}>
              Видимость модели
              <Status tone={deletedAt ? 'neutral' : 'good'}>
                {deletedAt ? 'В архиве' : 'На сайте'}
              </Status>
            </span>
          }
        >
          <ProductVisibilityGuard>
            {!deletedAt && (
              <OfficeProductForm
                action={productAction}
                submit={
                  recommended ? 'Убрать с главной' : 'Добавить на главную'
                }
                secondary
                protectChanges={false}
              >
                <div className={styles.setting}>
                  <strong>Подборка на главной</strong>
                  <p className="office-muted">
                    {recommended
                      ? 'Модель в подборке.'
                      : 'Модель не в подборке.'}{' '}
                    Показ меняется сразу, без публикации черновика.
                  </p>
                </div>
                <Hidden
                  fields={{
                    operation: recommended ? 'unrecommend' : 'recommend',
                    id,
                  }}
                />
              </OfficeProductForm>
            )}
            <OfficeProductForm
              action={productAction}
              submit={
                deletedAt ? 'Восстановить публикацию' : 'Архивировать модель'
              }
              secondary
              protectChanges={false}
              confirmation={
                deletedAt
                  ? 'На сайте появится последняя опубликованная версия.'
                  : 'Модель исчезнет из каталога. Отметка показа на главной сохранится. По прежней ссылке посетитель сможет запросить подбор.'
              }
            >
              <div className={styles.setting}>
                <strong>
                  {deletedAt ? 'Возврат на сайт' : 'Архивирование'}
                </strong>
                <p className="office-muted">
                  {deletedAt
                    ? `Последняя опубликованная версия снова появится в каталоге${recommended ? ' и на главной' : ''}.`
                    : `Модель исчезнет из каталога${recommended ? ' и с главной' : ''}. Её можно будет восстановить.`}
                </p>
              </div>
              <Hidden
                fields={{
                  operation: deletedAt ? 'restore' : 'archive',
                  id,
                }}
              />
            </OfficeProductForm>
          </ProductVisibilityGuard>
        </Panel>
      )}
      {current.draft && (
        <Panel id="product-draft" title="Черновик модели">
          <ProductVisibilityGuard>
            <OfficeProductForm
              action={productAction}
              submit="Удалить черновик"
              pendingLabel="Удаляем…"
              destructive
              protectChanges={false}
              snapshotFields={[]}
              confirmation={deletionEffect}
            >
              <div className={styles.setting}>
                <strong>Неопубликованные изменения</strong>
                <p className="office-muted">{deletionEffect}</p>
              </div>
              <Hidden
                fields={{
                  operation: 'deleteDraft',
                  id,
                  version: current.version,
                  back: catalog,
                }}
              />
            </OfficeProductForm>
          </ProductVisibilityGuard>
        </Panel>
      )}
    </>
  );
}
