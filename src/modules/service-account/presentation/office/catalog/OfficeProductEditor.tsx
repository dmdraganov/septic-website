import type { ReactNode } from 'react';
import { AsyncRegion } from '@/shared/presentation/components/AsyncRegion';
import {
  FieldSkeleton,
  LinesSkeleton,
} from '@/shared/presentation/components/DataSkeleton';
import { Skeleton } from '@/shared/presentation/components/Skeleton';
import { ProductGallery } from '@/modules/products/presentation/ui/widgets/ProductGallery';
import { ProductOverview } from '@/modules/products/presentation/ui/widgets/ProductOverview';
import { ProductCharacteristics } from '@/modules/products/presentation/ui/widgets/ProductCharacteristics';
import { ProductDescription } from '@/modules/products/presentation/ui/widgets/ProductDescription';
import { ProductCard } from '@/modules/products/presentation/ui/components/ProductCard';
import { randomUUID } from 'node:crypto';
import { mediaFilename } from '@/shared/domain/media/image';
import { notFound } from 'next/navigation';
import { officeReturnHref } from '../../../domain/office-search';
import {
  officeProduct,
  productDataSignature,
  productPreviewSignature,
} from '@/modules/products/application/management/office-catalog';
import {
  ActionField as Field,
  HiddenFields as Hidden,
} from '@/shared/presentation/components/forms/ActionForm';
import { OfficeForm } from '../OfficeForm';
import { OfficeImageUpload } from '../OfficeImageUpload';
import { OfficeProductGallery } from './OfficeProductGallery';
import { OfficeProductPublication } from './OfficeProductPublication';
import { productAction } from './product-actions';
import { publishProductDraft } from './publish-product-draft';
import {
  Disclosure,
  Heading,
  officeHref,
  OfficeViewNav,
  Panel,
} from '../office-ui';
import productDetailsStyles from '@/modules/products/presentation/ui/styles/product-details.module.css';

const saveFormId = 'office-publication-save-product';

const numbers = [
  ['heightMm', 'Высота, мм'],
  ['widthMm', 'Ширина, мм'],
  ['lengthMm', 'Длина, мм'],
  ['usersMin', 'Мин. пользователей'],
  ['usersMax', 'Макс. пользователей'],
  ['weightKg', 'Масса, кг'],
  ['performanceM3PerDay', 'Производительность, м³/сут'],
  ['peakFlowL', 'Залповый сброс, л'],
  ['energyConsumptionKwtPerDay', 'Энергопотребление, кВт·ч/сут'],
  ['depthInflowCm', 'Глубина подвода, см'],
] as const;

export function OfficeProductEditor({
  id,
  preview = false,
  backToCatalog,
  previewCard,
  result,
}: {
  id?: number;
  preview?: boolean;
  backToCatalog?: string;
  previewCard?: boolean;
  result?: string;
}) {
  const path = id ? '/admin/catalog/' + id : '/admin/catalog/new';
  const catalog =
    officeReturnHref(backToCatalog, ['/admin/catalog']) ?? '/admin/catalog';
  const auditBack = officeReturnHref(backToCatalog, ['/admin/audit']);
  const back = auditBack ?? (backToCatalog ? catalog : undefined);
  const editorHref = officeHref(path, { back });
  const previewHref = officeHref(path + '/preview', { back });
  const current = id
    ? officeProduct(id).then((product) => {
        if (!product) notFound();
        return product;
      })
    : null;
  const options = {
    id,
    preview,
    previewCard,
    result,
    path,
    back,
    catalog,
    previewHref,
  };
  const editor = current?.then((product) =>
    productEditorContent(product, options)
  );
  const newModel = editor ? undefined : productEditorContent(null, options);

  function region(
    render: (content: ReturnType<typeof productEditorContent>) => ReactNode,
    fallback: ReactNode
  ) {
    return editor ? (
      <AsyncRegion value={editor} fallback={fallback}>
        {render}
      </AsyncRegion>
    ) : (
      newModel && render(newModel)
    );
  }

  if (preview && current) {
    return (
      <>
        <Heading
          title="Предпросмотр модели"
          description={
            <AsyncRegion
              value={current}
              label={null}
              fallback={<Skeleton className="h-4 w-56" />}
              errorFallback={null}
            >
              {(product) =>
                product.draft
                  ? 'Сохранённый черновик карточки'
                  : product.product.deletedAt
                    ? 'Последняя публикация. Модель скрыта с сайта.'
                    : product.product.publishedAt
                      ? 'Опубликованная версия карточки'
                      : 'Модель скрыта с сайта.'
              }
            </AsyncRegion>
          }
          back={{ href: editorHref, label: 'К редактированию' }}
        />
        <OfficeViewNav
          label="Вид предпросмотра модели"
          items={[
            {
              href: officeHref(path + '/preview', {
                back,
                catalogPreview: 'card',
              }),
              label: 'Карточка в каталоге',
              current: previewCard,
            },
            {
              href: previewHref,
              label: 'Страница модели',
              current: !previewCard,
            },
          ]}
        />
        {region(({ previewBody }) => previewBody, <LinesSkeleton lines={6} />)}
      </>
    );
  }

  return (
    <>
      <Heading
        title={
          current ? (
            <AsyncRegion
              value={current}
              label={null}
              fallback={<Skeleton className="h-8 w-56" />}
              errorFallback="Карточка модели"
            >
              {({ data }) => data.name}
            </AsyncRegion>
          ) : (
            'Новая модель'
          )
        }
        back={{
          href: auditBack ?? catalog,
          label: auditBack ? 'К журналу' : 'К каталогу',
        }}
      />
      {current && (
        <nav
          aria-label="Разделы карточки модели"
          className="office-product-sections"
        >
          <a className="office-text-link" href="#product-details">
            Карточка
          </a>
          <a className="office-text-link" href="#product-gallery">
            Фотографии
          </a>
          {region(({ navigation }) => navigation, null)}
        </nav>
      )}
      <Panel id="product-details" title="Карточка модели">
        {region(
          ({ fields }) => fields,
          <div className="office-grid office-grid-two">
            <FieldSkeleton label="Название модели" />
            <FieldSkeleton label="Адрес в каталоге" />
            <FieldSkeleton label="Цена, ₽" />
            <FieldSkeleton label="Отвод воды" />
          </div>
        )}
      </Panel>
      {current && (
        <Panel
          id="product-gallery"
          title="Фотографии"
          count={
            <AsyncRegion
              value={current}
              label={null}
              fallback={<Skeleton className="h-4 w-8" />}
              errorFallback="—"
            >
              {({ images }) => images.length}
            </AsyncRegion>
          }
        >
          {region(({ gallery }) => gallery, <LinesSkeleton />)}
        </Panel>
      )}
      {region(({ publication }) => publication, null)}
    </>
  );
}

function productEditorContent(
  current: Awaited<ReturnType<typeof officeProduct>> | null,
  {
    id,
    preview,
    previewCard,
    result,
    path,
    back,
    catalog,
    previewHref,
  }: {
    id?: number;
    preview: boolean;
    previewCard?: boolean;
    result?: string;
    path: string;
    back?: string;
    catalog: string;
    previewHref: string;
  }
) {
  const data = current?.data;
  const images =
    current?.images.map((image) => ({
      ...image,
      path: mediaFilename('products', image.path)
        ? '/api/admin' + image.path
        : image.path,
    })) ?? [];
  const visibility = !current
    ? 'new'
    : current.product.deletedAt
      ? 'archived'
      : current.product.publishedAt
        ? 'published'
        : 'unpublished';
  const expectedVersion = current?.version;
  const fingerprint = current?.draft ? productPreviewSignature(current) : null;

  async function publish() {
    'use server';
    if (!id || expectedVersion === undefined || !fingerprint) {
      return { error: 'Сохраните карточку в черновик перед публикацией.' };
    }
    const result = await publishProductDraft(id, expectedVersion, fingerprint);
    return result.error
      ? result
      : {
          href: officeHref(path, {
            back,
            catalogResult:
              visibility === 'archived' ? 'archive-saved' : 'published',
          }),
        };
  }

  if (preview && current && id) {
    const model = {
      ...current.product,
      ...current.data,
      id,
      summary: current.data.summary ?? null,
      description: current.data.description ?? null,
      images,
    };
    return {
      previewBody: (
        <>
          {previewCard ? (
            <div className="office-product-card-preview">
              <ProductCard
                product={model}
                previewHref={previewHref}
                previewImageSrc={images[0]?.path}
              />
            </div>
          ) : (
            <article
              className={`${productDetailsStyles.productPage} office-product-preview`}
            >
              <div className={productDetailsStyles.productDetailGrid}>
                <ProductGallery name={model.name} images={images} />
                <ProductOverview product={model} preview />
              </div>
              <ProductCharacteristics product={model} />
              <ProductDescription description={model.description} />
            </article>
          )}
          {current.draft && (
            <OfficeProductPublication
              action={publish}
              visibility={visibility}
              hasDraft
            />
          )}
        </>
      ),
    };
  }
  return {
    navigation: (
      <>
        {current && (
          <>
            {current.product.publishedAt && (
              <a className="office-text-link" href="#product-visibility">
                Видимость
              </a>
            )}
            {current.draft && (
              <a className="office-text-link" href="#product-draft">
                Черновик
              </a>
            )}
          </>
        )}
      </>
    ),
    fields: (
      <OfficeForm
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
              ? productDataSignature(
                  current.data,
                  current.product.officeRevision
                )
              : undefined,
            key: !id ? randomUUID() : undefined,
            back,
          }}
        />
        <div className="office-grid office-grid-two">
          <Field
            name="name"
            label="Название модели"
            initial={data?.name}
            maxLength={65}
            hint="До 65 символов."
            required
          />
          <Field
            name="slug"
            label="Адрес в каталоге"
            initial={data?.slug}
            maxLength={50}
            placeholder="tanos-5…"
            hint={
              id
                ? 'Адрес задан при создании модели.'
                : 'Часть ссылки на модель, например tanos-5.'
            }
            spellCheck={false}
            required
            readOnly={Boolean(id)}
          />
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
        <div className="office-product-fields">
          <h3>Технические характеристики</h3>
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
        </div>
      </OfficeForm>
    ),
    gallery:
      current && id ? (
        <>
          {images.length < 24 ? (
            <Disclosure open={images.length === 0} title="Загрузить фотографию">
              <OfficeImageUpload id={id} />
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
      ) : null,
    publication: (
      <>
        {current && id && (
          <>
            {current.product.publishedAt && (
              <Panel id="product-visibility" title="Видимость модели">
                <OfficeForm
                  action={productAction}
                  submit={
                    current.product.deletedAt
                      ? 'Восстановить публикацию'
                      : 'Архивировать модель'
                  }
                  secondary
                  protectChanges={false}
                  confirmation={
                    current.product.deletedAt
                      ? 'На сайте появится последняя опубликованная версия.'
                      : `Модель исчезнет из каталога. Прямая ссылка /products/${current.product.slug} перестанет открываться.`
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
            {current.draft && (
              <Panel id="product-draft" title="Черновик модели">
                <OfficeForm
                  action={productAction}
                  submit="Удалить черновик"
                  pendingLabel="Удаляем…"
                  destructive
                  protectChanges={false}
                  snapshotFields={[]}
                  confirmation={
                    (visibility === 'unpublished'
                      ? 'Карточка модели и её фотографии будут удалены из каталога админки.'
                      : visibility === 'archived'
                        ? 'Последняя опубликованная версия останется в архиве.'
                        : 'На сайте останется последняя опубликованная версия.') +
                    ' Правки в редакторе будут потеряны.'
                  }
                >
                  <Hidden
                    fields={{
                      operation: 'deleteDraft',
                      id,
                      version: current.version,
                      back: catalog,
                    }}
                  />
                </OfficeForm>
              </Panel>
            )}
          </>
        )}
        <OfficeProductPublication
          action={publish}
          visibility={visibility}
          hasDraft={Boolean(current?.draft)}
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
      </>
    ),
  };
}
