import { OfficeFilterForm } from '../OfficeFilterForm';
import { randomUUID } from 'node:crypto';
import Link from 'next/link';
import {
  ActionField as Field,
  HiddenFields as Hidden,
} from '@/shared/presentation/components/forms/ActionForm';
import { OfficeForm } from '../OfficeForm';
import { officeAction } from '../office-actions';
import { Disclosure, officeHref, Panel, Status, when } from '../office-ui';
import { RequestAccountForm, RequestAccountRegion } from './RequestAccountForm';

import type {
  RequestDetailData,
  RequestSnapshot,
  Accounts,
} from './office-request-detail-types';

function inviteStatus(
  invite: {
    consumedAt: Date | null;
    revokedAt: Date | null;
    expiresAt: Date;
  },
  hasReview = false
) {
  if (invite.consumedAt) return 'Использовано';
  if (invite.revokedAt || hasReview) return 'Отозвано';
  return invite.expiresAt > new Date() ? 'Действует' : 'Просрочено';
}

export function RequestAccountPanel({
  request,
  account,
  admin,
  snapshot,
  backValue,
  accountQuery,
  candidates,
}: {
  request: RequestDetailData['request'];
  account: RequestDetailData['account'];
  admin: boolean;
  snapshot: RequestSnapshot;
  backValue: string | undefined;
  accountQuery: string;
  candidates: Accounts;
}) {
  const total = candidates[0]?.total ?? 0;
  return (
    <RequestAccountRegion linked={Boolean(account)}>
      <Panel
        title="Связь с кабинетом"
        action={
          account ? (
            <Status tone="good">Привязана</Status>
          ) : (
            <Status>Без аккаунта</Status>
          )
        }
      >
        <div className="office-request-account">
          {account ? (
            <>
              <div className="office-account-identity">
                <Link
                  className="office-text-link"
                  data-linked-account
                  href={'/admin/clients/' + account.id}
                >
                  {account.name || account.email} (№{account.id})
                </Link>
                {account.name && <span>{account.email}</span>}
                {account.phone && <span>{account.phone}</span>}
              </div>
              {admin && (
                <Disclosure title="Исправить привязку">
                  <OfficeForm
                    action={officeAction}
                    submit="Отвязать аккаунт"
                    confirmation="Прежний аккаунт потеряет доступ к заявке. При отвязке покупки доступ также закроется к установке и связанным заявкам этого аккаунта."
                  >
                    <Hidden fields={{ ...snapshot, operation: 'unlink' }} />
                    <Field
                      name="reason"
                      label="Причина отвязки"
                      required
                      maxLength={500}
                    />
                  </OfficeForm>
                </Disclosure>
              )}
            </>
          ) : (
            <>
              <OfficeFilterForm
                className="office-filters"
                action={
                  '/admin/requests/' + snapshot.requestId + '#request-account'
                }
                data-confirm-navigation
              >
                <Hidden fields={{ back: backValue }} />
                <Field
                  name="account"
                  label="Поиск аккаунта"
                  type="search"
                  initial={accountQuery}
                  placeholder="Телефон, имя или email"
                  maxLength={100}
                />
                <button className="action-button action-secondary">
                  Найти
                </button>
              </OfficeFilterForm>
              {candidates.length ? (
                <>
                  {total > candidates.length && (
                    <p className="office-muted">
                      Показаны {candidates.length} из {total}. Уточните поиск по
                      номеру телефона или email.
                    </p>
                  )}
                  <RequestAccountForm
                    key={accountQuery}
                    snapshot={snapshot}
                    commandKey={randomUUID()}
                    requestContact={{
                      name: request.name,
                      phone: request.phone,
                    }}
                    accounts={candidates.map(({ id, name, email, phone }) => ({
                      id,
                      name,
                      email,
                      phone,
                    }))}
                  />
                </>
              ) : (
                <p className="office-muted">
                  {accountQuery
                    ? 'Аккаунт не найден. Попробуйте другое имя, телефон или email.'
                    : 'Введите телефон, имя или email клиента.'}
                </p>
              )}
            </>
          )}
        </div>
      </Panel>
    </RequestAccountRegion>
  );
}

export function RelatedRequestsPanel({
  linkedIds,
  admin,
  snapshot,
  duplicates,
}: {
  linkedIds: number[];
  admin: boolean;
  snapshot: RequestSnapshot;
  duplicates: RequestDetailData['candidates'];
}) {
  return (
    <Panel title="Связанные заявки">
      {linkedIds.length > 0 && (
        <ul className="office-link-list">
          {linkedIds.map((id) => (
            <li key={id}>
              <Link href={'/admin/requests/' + id}>Заявка №{id}</Link>
              {admin && (
                <Disclosure title="Снять связь">
                  <OfficeForm
                    action={officeAction}
                    submit="Снять связь"
                    protectChanges
                  >
                    <Hidden
                      fields={{
                        ...snapshot,
                        operation: 'unlinkDuplicate',
                        relatedId: id,
                      }}
                    />
                    <Field
                      name="reason"
                      label="Причина исправления"
                      required
                      maxLength={500}
                    />
                  </OfficeForm>
                </Disclosure>
              )}
            </li>
          ))}
        </ul>
      )}
      {duplicates.length > 0 && (
        <p className="office-muted">
          Совпадают телефон и адрес:{' '}
          {duplicates.map(({ id }) => (
            <Link key={id} href={'/admin/requests/' + id}>
              {' '}
              №{id}{' '}
            </Link>
          ))}
        </p>
      )}
      <Disclosure title="Связать возможный дубль">
        <OfficeForm action={officeAction} submit="Связать заявки">
          <Hidden
            fields={{ operation: 'duplicate', requestId: snapshot.requestId }}
          />
          <Field
            name="relatedId"
            label="Номер другой заявки"
            type="number"
            min="1"
            initial={duplicates[0]?.id}
            required
          />
        </OfficeForm>
      </Disclosure>
    </Panel>
  );
}

export function ReviewInvitationPanel({
  request,
  data,
}: {
  request: RequestDetailData['request'];
  data: Pick<RequestDetailData, 'invites' | 'review'>;
}) {
  return (
    <>
      {request.status === 'completed' && (
        <Panel title="Приглашение оставить отзыв">
          {data.review ? (
            <Link
              className="office-text-link"
              href={
                officeHref('/admin/reviews', { review: data.review.id }) +
                '#review-' +
                data.review.id
              }
            >
              Перейти к отзыву
            </Link>
          ) : (
            <OfficeForm
              action={officeAction}
              submit={
                data.invites.some((item) => inviteStatus(item) === 'Действует')
                  ? 'Перевыпустить ссылку'
                  : 'Создать ссылку'
              }
              pendingLabel="Готовим ссылку…"
              confirmation={
                data.invites.some((item) => inviteStatus(item) === 'Действует')
                  ? 'Прежняя ссылка перестанет работать. Передайте клиенту новую ссылку.'
                  : undefined
              }
            >
              <Hidden
                fields={{
                  operation: 'issueReviewInvite',
                  requestId: request.id,
                  key: randomUUID(),
                }}
              />
            </OfficeForm>
          )}
          <ul className="office-detail-list">
            {data.invites.map((invite) => (
              <li key={invite.id}>
                <div>
                  <strong>{inviteStatus(invite, Boolean(data.review))}</strong>
                  <small>До {when.format(invite.expiresAt)}</small>
                </div>
                {inviteStatus(invite, Boolean(data.review)) === 'Действует' && (
                  <OfficeForm
                    action={officeAction}
                    submit="Отозвать"
                    secondary
                    inline
                    confirmation="По этой ссылке больше нельзя будет отправить отзыв."
                  >
                    <Hidden
                      fields={{
                        operation: 'revokeReviewInvite',
                        inviteId: invite.id,
                      }}
                    />
                  </OfficeForm>
                )}
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </>
  );
}
