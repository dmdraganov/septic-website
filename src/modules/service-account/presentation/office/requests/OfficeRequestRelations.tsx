import type { ReactNode } from 'react';
import { AsyncRegion } from '@/shared/presentation/components/AsyncRegion';
import { requestAccountImpact } from '../../../infra/office/requests.queries';
import { randomUUID } from 'node:crypto';
import Link from 'next/link';
import {
  ActionField as Field,
  HiddenFields as Hidden,
} from '@/shared/presentation/components/forms/ActionForm';
import { OfficeForm } from '../OfficeForm';
import {
  linkDuplicateRequest,
  unlinkDuplicateRequest,
  unlinkRequestAccount,
} from './request-actions';
import {
  issueReviewInvite,
  revokeReviewInvite,
} from '../reviews/review-actions';
import { Disclosure, officeHref, Panel, Status, when } from '../office-ui';
import { RequestAccountForm, RequestAccountRegion } from './RequestAccountForm';
import { requestLabels } from '../labels';

import type {
  RequestDetailData,
  RequestSnapshot,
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
  if (invite.revokedAt) return 'Отозвано';
  if (invite.expiresAt <= new Date()) return 'Просрочено';
  return hasReview ? 'Отозвано' : 'Действует';
}

export function RequestAccountPanel({
  request,
  account,
  admin,
  snapshot,
  accountQuery,
}: {
  request: RequestDetailData['request'];
  account: RequestDetailData['account'];
  admin: boolean;
  snapshot: RequestSnapshot;
  accountQuery: string;
}) {
  return (
    <RequestAccountRegion linked={Boolean(account)}>
      <Panel
        title="Доступ клиента к заявке"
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
                <>
                  <Disclosure title="Перенести доступ в другой кабинет">
                    <AsyncRegion
                      value={requestAccountImpact(
                        snapshot.requestId,
                        account.id
                      )}
                      fallback={null}
                      label={null}
                    >
                      {(impact) => (
                        <RequestAccountForm
                          key={account.id}
                          snapshot={snapshot}
                          commandKey={randomUUID()}
                          requestContact={{
                            name: request.name,
                            phone: request.phone,
                          }}
                          initialQuery={accountQuery}
                          replacement={{ currentId: account.id, ...impact }}
                        />
                      )}
                    </AsyncRegion>
                  </Disclosure>
                  <Disclosure title="Закрыть доступ из кабинета">
                    <OfficeForm
                      action={unlinkRequestAccount}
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
                </>
              )}
            </>
          ) : (
            <RequestAccountForm
              snapshot={snapshot}
              commandKey={randomUUID()}
              requestContact={{ name: request.name, phone: request.phone }}
              initialQuery={accountQuery}
            />
          )}
        </div>
      </Panel>
    </RequestAccountRegion>
  );
}

export function RelatedRequestsPanelFrame({
  children,
}: {
  children: ReactNode;
}) {
  return <Panel title="Связанные заявки">{children}</Panel>;
}
export function RelatedRequestsPanelBody({
  linkedIds,
  admin,
  snapshot,
  duplicates,
  request,
  topic,
}: {
  linkedIds: number[];
  admin: boolean;
  snapshot: RequestSnapshot;
  duplicates: RequestDetailData['candidates'];
  request: RequestDetailData['request'];
  topic: string;
}) {
  return (
    <>
      {linkedIds.length > 0 && (
        <ul className="office-link-list">
          {linkedIds.map((id) => (
            <li key={id}>
              <Link href={'/admin/requests/' + id}>Заявка №{id}</Link>
              {admin && (
                <Disclosure title="Снять связь">
                  <OfficeForm
                    action={unlinkDuplicateRequest}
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
        <>
          <p className="office-muted">
            У этих заявок совпадают телефон и адрес.
          </p>
          {duplicates.map((candidate) => (
            <Disclosure
              key={candidate.id}
              title={'Сравнить с заявкой №' + candidate.id}
            >
              <div className="office-grid office-grid-two">
                {[{ ...request, topic }, candidate].map((item) => (
                  <dl key={item.id} className="office-definition">
                    <div>
                      <dt>Заявка</dt>
                      <dd>
                        {item.topic} №{item.id}
                      </dd>
                    </div>
                    <div>
                      <dt>Клиент</dt>
                      <dd>{item.name}</dd>
                    </div>
                    <div>
                      <dt>Статус</dt>
                      <dd>{requestLabels[item.status]}</dd>
                    </div>
                    <div>
                      <dt>Поступила</dt>
                      <dd>{when.format(item.createdAt)}</dd>
                    </div>
                    <div>
                      <dt>Выезд</dt>
                      <dd>
                        {item.scheduledAt
                          ? when.format(item.scheduledAt)
                          : 'Не назначен'}
                      </dd>
                    </div>
                  </dl>
                ))}
              </div>
              <OfficeForm
                action={linkDuplicateRequest}
                submit={'Связать с заявкой №' + candidate.id}
              >
                <Hidden
                  fields={{
                    ...snapshot,
                    operation: 'duplicate',
                    relatedId: candidate.id,
                  }}
                />
              </OfficeForm>
            </Disclosure>
          ))}
        </>
      )}
      <Disclosure title="Связать заявку по номеру">
        <OfficeForm action={linkDuplicateRequest} submit="Связать заявки">
          <Hidden fields={{ ...snapshot, operation: 'duplicate' }} />
          <Field
            name="relatedId"
            label="Номер другой заявки"
            type="number"
            min="1"
            required
          />
        </OfficeForm>
      </Disclosure>
    </>
  );
}

export function ReviewInvitationPanel({
  request,
  data,
  back,
}: {
  request: RequestDetailData['request'];
  data: Pick<RequestDetailData, 'invites' | 'review'>;
  back?: string;
}) {
  const activeInvite = data.invites.find(
    (item) => inviteStatus(item) === 'Действует'
  );
  return (
    <>
      {request.status === 'completed' && (
        <Panel title="Приглашение оставить отзыв" id="review-invitation">
          {data.review ? (
            <Link
              className="office-text-link"
              href={
                officeHref('/admin/reviews/' + data.review.id, { back }) +
                '#review-' +
                data.review.id
              }
            >
              Перейти к отзыву
            </Link>
          ) : (
            <OfficeForm
              action={issueReviewInvite}
              submit={activeInvite ? 'Перевыпустить ссылку' : 'Создать ссылку'}
              pendingLabel="Готовим ссылку…"
              confirmation={
                activeInvite
                  ? 'Прежняя ссылка перестанет работать. Передайте клиенту новую ссылку.'
                  : undefined
              }
            >
              <Hidden
                fields={{
                  operation: 'issueReviewInvite',
                  requestId: request.id,
                  expectedActiveInviteId: activeInvite?.id ?? 0,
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
                    action={revokeReviewInvite}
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
