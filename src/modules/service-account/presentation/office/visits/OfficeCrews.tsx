import { AsyncRegion } from '@/shared/presentation/components/AsyncRegion';
import { LinesSkeleton } from '@/shared/presentation/components/DataSkeleton';
import {
  ActionField as Field,
  HiddenFields as Hidden,
} from '@/shared/presentation/components/forms/ActionForm';
import { crewRows } from '../../../infra/office/visits.queries';
import { OfficeForm } from '../OfficeForm';
import { officeAction } from '../office-actions';
import { Disclosure, Empty, Heading, Panel, Status } from '../office-ui';

type Crew = Awaited<ReturnType<typeof crewRows>>[number];

export function OfficeCrews() {
  return (
    <>
      <Heading
        title="Бригады"
        back={{ href: '/admin/visits', label: 'К расписанию выездов' }}
      />
      <Panel title="Список бригад" id="crews">
        <AsyncRegion value={crewRows()} fallback={<LinesSkeleton lines={4} />}>
          {(crews) =>
            crews.length ? (
              crews.map((crew) => (
                <Disclosure
                  key={crew.id}
                  id={'crew-' + crew.id}
                  title={
                    <span className="office-meta">
                      <span>{crew.name}</span>
                      <Status tone={crew.active ? 'good' : 'neutral'}>
                        {crew.active ? 'Доступна' : 'Отключена'}
                      </Status>
                    </span>
                  }
                >
                  <CrewForm crew={crew} />
                </Disclosure>
              ))
            ) : (
              <Empty>
                Бригад пока нет. Добавьте бригаду, чтобы назначать ей выезды.
              </Empty>
            )
          }
        </AsyncRegion>
      </Panel>
      <Panel title="Новая бригада">
        <CrewForm />
      </Panel>
    </>
  );
}

function CrewForm({ crew }: { crew?: Crew }) {
  return (
    <OfficeForm
      action={officeAction}
      submit={crew ? 'Сохранить бригаду' : 'Добавить бригаду'}
    >
      <Hidden fields={{ operation: 'crew', crewId: crew?.id }} />
      <Field
        name="name"
        label="Название"
        initial={crew?.name}
        maxLength={100}
        required
      />
      <label className="action-check">
        <input
          type="checkbox"
          name="active"
          defaultChecked={crew?.active ?? true}
        />
        Доступна для назначения выездов
      </label>
    </OfficeForm>
  );
}
