import { AsyncRegion } from '@/shared/presentation/components/AsyncRegion';
import {
  FieldSkeleton,
  LinesSkeleton,
} from '@/shared/presentation/components/DataSkeleton';
import { Skeleton } from '@/shared/presentation/components/Skeleton';
import { ProductGallery } from '../ui/widgets/ProductGallery';
import { ProductOverview } from '../ui/widgets/ProductOverview';
import { ProductCharacteristics } from '../ui/widgets/ProductCharacteristics';
import { ProductDescription } from '../ui/widgets/ProductDescription';
import { ProductCard } from '../ui/components/ProductCard';
import { randomUUID } from 'node:crypto';
import { mediaFilename } from '@/shared/domain/media/image';
import { notFound } from 'next/navigation';
import { officeReturnHref } from '@/modules/service-account/domain/office-search';
import {
  officeProduct,
  productDataSignature,
  productPreviewSignature,
} from '@/modules/products/application/management/office-catalog';
import {
  ActionField as Field,
  HiddenFields as Hidden,
} from '@/shared/presentation/components/forms/ActionForm';
import { OfficeForm } from '@/modules/service-account/presentation/office/OfficeForm';
import { OfficeImageUpload } from '@/modules/service-account/presentation/office/OfficeImageUpload';
import { OfficeProductGallery } from './OfficeProductGallery';
import { OfficeProductPublication } from './OfficeProductPublication';
import { productAction, publishProductDraft } from './product-actions';
import {
  Disclosure,
  Heading,
  officeHref,
  OfficeViewNav,
  Panel,
} from '@/modules/service-account/presentation/office/office-ui';
import productDetailsStyles from '../ui/styles/product-details.module.css';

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

type ProductSnapshot = NonNullable<Awaited<ReturnType<typeof officeProduct>>>;

type EditorLinks = {
  path: string;
  back: string | undefined;
  catalog: string;
  auditBack: string | undefined;
  previewHref: string;
};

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
      <ProductPreview
        current={current}
        links={links}
        previewCard={previewCard}
      />
    ) : (
      <ProductEditor links={links} current={current} result={result} />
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

function ProductPreview({
  current,
  links: { path, back, previewHref },
  previewCard,
}: {
  current: ProductSnapshot | undefined;
  links: EditorLinks;
  previewCard?: boolean;
}) {
  let description;
  if (!current) description = <Skeleton className="h-4 w-56" />;
  else if (current.draft) description = 'Сохранённый черновик карточки';
  else if (current.product.deletedAt)
    description = 'Последняя публикация. Модель скрыта с сайта.';
  else if (current.product.publishedAt)
    description = 'Опубликованная версия карточки';
  else description = 'Модель скрыта с сайта.';

  return (
    <>
      <Heading
        title="Предпросмотр модели"
        description={description}
        back={{ href: officeHref(path, { back }), label: 'К редактированию' }}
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
      {current ? (
        <>
          <ProductPreviewBody
            current={current}
            previewCard={previewCard}
            previewHref={previewHref}
          />
          {current.draft && (
            <OfficeProductPublication
              action={productPublishAction(current, { path, back })}
              visibility={productVisibility(current)}
              hasDraft
            />
          )}
        </>
      ) : (
        <LinesSkeleton lines={6} />
      )}
    </>
  );
}

function ProductPreviewBody({
  current,
  previewCard,
  previewHref,
}: {
  current: ProductSnapshot;
  previewCard?: boolean;
  previewHref: string;
}) {
  const images = editorImages(current);
  const model = {
    ...current.product,
    ...current.data,
    summary: current.data.summary ?? null,
    description: current.data.description ?? null,
    images,
  };
  if (previewCard) {
    return (
      <div className="office-product-card-preview">
        <ProductCard
          product={model}
          previewHref={previewHref}
          previewImageSrc={images[0]?.path}
        />
      </div>
    );
  }
  return (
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
  );
}

function ProductEditor({
  current,
  links,
  result,
}: {
  current: ProductSnapshot | null | undefined;
  links: EditorLinks;
  result?: string;
}) {
  const { auditBack, back, catalog, previewHref } = links;
  const loading = current === undefined;
  const images = current ? editorImages(current) : [];
  return (
    <>
      <Heading
        title={
          loading ? (
            <Skeleton className="h-8 w-56" />
          ) : (
            (current?.data.name ?? 'Новая модель')
          )
        }
        back={{
          href: auditBack ?? catalog,
          label: auditBack ? 'К журналу' : 'К каталогу',
        }}
      />
      {current !== null && (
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
      <Panel id="product-details" title="Карточка модели">
        {loading ? (
          <div className="office-grid office-grid-two">
            <FieldSkeleton label="Название модели" />
            <FieldSkeleton label="Адрес в каталоге" />
            <FieldSkeleton label="Цена, ₽" />
            <FieldSkeleton label="Отвод воды" />
          </div>
        ) : (
          <ProductFields current={current} back={back} />
        )}
      </Panel>
      {current !== null && (
        <Panel
          id="product-gallery"
          title="Фотографии"
          count={loading ? <Skeleton className="h-4 w-8" /> : images.length}
        >
          {current ? (
            <ProductPhotos current={current} images={images} />
          ) : (
            <LinesSkeleton />
          )}
        </Panel>
      )}
      {current && (
        <ProductVisibilityAndDraft current={current} catalog={catalog} />
      )}
      {!loading && (
        <OfficeProductPublication
          action={productPublishAction(current, links)}
          visibility={productVisibility(current)}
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
      )}
    </>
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
  return (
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
            ? productDataSignature(current.data, current.product.officeRevision)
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
  );
}

function ProductVisibilityAndDraft({
  current,
  catalog,
}: {
  current: ProductSnapshot;
  catalog: string;
}) {
  const id = current.product.id;
  const visibility = productVisibility(current);
  return (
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
                operation: current.product.deletedAt ? 'restore' : 'archive',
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
  );
}
