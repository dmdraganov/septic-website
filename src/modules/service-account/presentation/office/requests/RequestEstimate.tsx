'use client';

import { useState } from 'react';
import {
  ActionField,
  HiddenFields,
} from '@/shared/presentation/components/forms/ActionForm';
import {
  calculateEstimate,
  type Estimate,
} from '../../../domain/request-estimate';
import { OfficeForm } from '../OfficeForm';
import { OfficeActionDialog } from '../OfficeActionDialog';
import { Panel } from '../office-ui';
import { saveRequestEstimate } from './request-actions';
import type { RequestSnapshot } from './office-request-detail-types';
import styles from './request-estimate.module.css';

const rubles = new Intl.NumberFormat('ru-RU');
function amount(kopecks: number, input = false) {
  const integer = Math.floor(kopecks / 100);
  const fraction = kopecks % 100;
  const decimals = fraction ? ',' + String(fraction).padStart(2, '0') : '';
  return input ? integer + decimals : rubles.format(integer) + decimals + ' ₽';
}

function Total({
  estimate,
}: {
  estimate: ReturnType<typeof calculateEstimate>;
}) {
  const { invalid, missing, total } = estimate;
  return (
    <div className={styles.total} role="status">
      {invalid.length ? (
        <p>Проверьте суммы: {invalid.join(', ')}.</p>
      ) : total === null ? (
        <p>Смета не заполнена</p>
      ) : (
        <>
          <strong>
            {missing.length ? 'Согласовано на данный момент' : 'Итого'}{' '}
            <span>{amount(total)}</span>
          </strong>
          {missing.length > 0 && (
            <small>Не согласовано: {missing.join(', ')}</small>
          )}
        </>
      )}
    </div>
  );
}

function EstimateEditor({
  initial,
  snapshot,
}: {
  initial: Estimate;
  snapshot: RequestSnapshot;
}) {
  const [values, setValues] = useState(initial);
  return (
    <OfficeForm
      action={saveRequestEstimate}
      submit="Сохранить смету"
      protectChanges
    >
      <HiddenFields fields={{ ...snapshot, operation: 'estimate' }} />
      {calculateEstimate(initial).rows.map(({ name, label, kopecks }) => (
        <ActionField
          key={name}
          name={name}
          label={`${label}, ₽`}
          inputMode="decimal"
          initial={kopecks === null ? initial[name] : amount(kopecks, true)}
          onChange={(event) =>
            setValues({ ...values, [name]: event.currentTarget.value })
          }
        />
      ))}
      <Total estimate={calculateEstimate(values)} />
    </OfficeForm>
  );
}

export function RequestEstimatePanel({
  values,
  snapshot,
}: {
  values: Estimate;
  snapshot: RequestSnapshot;
}) {
  const estimate = calculateEstimate(values);
  const empty = estimate.missing.length === estimate.rows.length;
  return (
    <Panel title="Смета">
      {empty ? (
        <p className="office-muted">Суммы ещё не указаны</p>
      ) : (
        <>
          <dl className={styles.rows}>
            {estimate.rows.map(({ name, label, kopecks }) => (
              <div key={name}>
                <dt>{label}</dt>
                <dd>
                  {kopecks === null
                    ? estimate.invalid.includes(label)
                      ? 'Ошибка'
                      : 'Не согласовано'
                    : amount(kopecks)}
                </dd>
              </div>
            ))}
          </dl>
          <Total estimate={estimate} />
        </>
      )}
      <OfficeActionDialog title={empty ? 'Заполнить смету' : 'Изменить смету'}>
        <EstimateEditor
          key={snapshot.revision}
          initial={values}
          snapshot={snapshot}
        />
      </OfficeActionDialog>
    </Panel>
  );
}
