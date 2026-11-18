import { OfficeFilterForm, OfficeFilterSubmit } from '../OfficeFilterForm';
import Link from 'next/link';
import { OfficeDateField } from '../OfficeDateField';
import { moscowDate } from '../../../domain/service-account';
import { equipmentList } from '../../../infra/office/equipment.queries';
import { type Search } from '@/modules/service-account/domain/office-search';
import {
  ActionField as Field,
  HiddenFields as Hidden,
} from '@/shared/presentation/components/forms/ActionForm';
import {
  DataTable,
  Empty,
  Heading,
  OfficePagination,
  OfficeDate,
  officeHref,
  Panel,
  Status,
} from '../office-ui';

export async function OfficeEquipment({ search }: { search: Search }) {
  const list = await equipmentList(search);
  const equipment = list.rows;
  const today = moscowDate();
  const href = officeHref('/admin/equipment', search);
  return (
    <>
      <Heading
        title="Оборудование"
        description="Карточки установок и сроки следующего обслуживания."
        action={
          <Link className="action-button" href="/admin/equipment/new">
            Добавить установку
          </Link>
        }
      />
      <nav className="office-tabs" aria-label="Списки оборудования">
        <Link
          href="/admin/equipment"
          aria-current={search.view !== 'overdue' ? 'page' : undefined}
        >
          Все установки
        </Link>
        <Link
          href="/admin/equipment?view=overdue"
          aria-current={search.view === 'overdue' ? 'page' : undefined}
        >
          Просрочено обслуживание
        </Link>
      </nav>
      <OfficeFilterForm
        key={JSON.stringify(search)}
        className="office-filters"
        action="/admin/equipment"
      >
        <Hidden fields={{ view: search.view, customer: search.customer }} />
        <Field
          name="q"
          type="search"
          label="Поиск установки"
          initial={search.q}
          maxLength={100}
          placeholder="Адрес, телефон или серийный номер…"
        />
        <OfficeDateField
          name="from"
          label="Обслуживание с"
          initial={search.from}
        />
        <OfficeDateField name="to" label="По" initial={search.to} />
        <OfficeFilterSubmit>Показать</OfficeFilterSubmit>
        {(search.q ||
          search.from ||
          search.to ||
          search.customer ||
          search.view) && (
          <Link className="office-text-link" href="/admin/equipment">
            Сбросить
          </Link>
        )}
      </OfficeFilterForm>
      <Panel title="Установки" count={list.total}>
        {equipment.length ? (
          <DataTable
            columns={[
              'Установка',
              'Клиент',
              'Объект',
              'Следующее обслуживание',
            ]}
            rows={equipment.map(({ equipment, product, customer }) => ({
              key: equipment.id,
              cells: [
                <Link
                  key="equipment"
                  className="office-record-link"
                  href={officeHref('/admin/equipment/' + equipment.id, {
                    back: href,
                  })}
                >
                  {product} №{equipment.id}
                </Link>,
                customer,
                equipment.locality + ', ' + equipment.address,
                equipment.nextServiceOn ? (
                  <Status
                    tone={
                      equipment.nextServiceOn < today ? 'attention' : 'neutral'
                    }
                  >
                    {equipment.nextServiceOn < today && 'Просрочено: '}
                    <OfficeDate day={equipment.nextServiceOn} />
                  </Status>
                ) : (
                  'Не назначено'
                ),
              ],
            }))}
          />
        ) : (
          <Empty>Установок с такими условиями нет.</Empty>
        )}
      </Panel>
      <OfficePagination
        path="/admin/equipment"
        search={search}
        pagination={list}
      />
    </>
  );
}
