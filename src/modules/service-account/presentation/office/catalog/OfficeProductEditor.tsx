import { ProductGallery } from '@/modules/products/presentation/ui/widgets/ProductGallery';
import { ProductOverview } from '@/modules/products/presentation/ui/widgets/ProductOverview';
import { ProductCharacteristics } from '@/modules/products/presentation/ui/widgets/ProductCharacteristics';
import { ProductDescription } from '@/modules/products/presentation/ui/widgets/ProductDescription';
import { randomUUID } from 'node:crypto';
import { notFound } from 'next/navigation';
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
import { Disclosure, Heading, Panel } from '../office-ui';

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

export async function OfficeProductEditor({
  id,
  preview = false,
  backToCatalog,
}: {
  id?: number;
  preview?: boolean;
  backToCatalog?: string;
}) {
  const current = id ? await officeProduct(id) : null;
  if (id && !current) notFound();
  const data = current?.data;
  const path = id ? '/admin/catalog/' + id : '/admin/catalog/new';
  const catalog =
    backToCatalog && /^\/admin\/catalog(\?|$)/.test(backToCatalog)
      ? backToCatalog
      : '/admin/catalog';
  const query = backToCatalog
    ? '?' + new URLSearchParams({ back: catalog })
    : '';
  const editorHref = path + query;
  const images =
    current?.images.map((image) => ({
      ...image,
      path: image.path.startsWith('/media/')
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
    return !result.error && preview ? { href: editorHref } : result;
  }

  if (preview && current && id) {
    const model = {
      ...current.product,
      ...current.data,
      id,
      summary: current.data.summary ?? null,
      description: current.data.description ?? null,
    };
    return (
      <>
        <Heading
          title="Предпросмотр модели"
          description={
            current.draft
              ? 'Сохранённый черновик карточки'
              : 'Опубликованная версия карточки'
          }
          back={{ href: editorHref, label: 'К редактированию' }}
        />
        <article className="product-page office-product-preview">
          <div className="product-detail-grid">
            <ProductGallery name={model.name} images={images} />
            <ProductOverview product={model} preview />
          </div>
          <ProductCharacteristics product={model} />
          <ProductDescription description={model.description} />
        </article>
        {current.draft && (
          <OfficeProductPublication
            action={publish}
            visibility={visibility}
            hasDraft
          />
        )}
      </>
    );
  }
  return (
    <>
      <Heading
        title={data?.name ?? 'Новая модель'}
        back={{ href: catalog, label: 'К каталогу' }}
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
        </nav>
      )}
      <Panel id="product-details" title="Карточка модели">
        <OfficeForm
          action={productAction}
          submit="Сохранить черновик"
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
              hint="На карточке в списке моделей."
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
      </Panel>
      {current && id && (
        <>
          <Panel id="product-gallery" title="Фотографии" count={images.length}>
            <Disclosure open={images.length === 0} title="Загрузить фотографию">
              <OfficeImageUpload id={id} />
            </Disclosure>
            <OfficeProductGallery
              id={id}
              version={current.version}
              images={images}
              action={productAction}
            />
          </Panel>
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
        previewHref={current ? path + '/preview' + query : undefined}
      />
    </>
  );
}
