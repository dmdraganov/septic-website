import { randomUUID } from 'node:crypto';
import Link from 'next/link';
import {
  ActionField as Field,
  HiddenFields as Hidden,
} from '@/shared/presentation/components/forms/ActionForm';
import { OfficeForm } from '../OfficeForm';
import { unlinkRequestAccount } from './request-actions';
import {
  issueReviewInvite,
  revokeReviewInvite,
} from '../reviews/review-actions';
import { officeHref, Panel, Status, when } from '../office-ui';
import { OfficeActionDialog } from '../OfficeActionDialog';
import { RequestAccountForm, RequestAccountRegion } from './RequestAccountForm';
import type { OfficeAccount } from '../clients/OfficeAccountChoice';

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
  clientHref,
  admin,
  snapshot,
  accountQuery,
  matches,
}: {
  request: RequestDetailData['request'];
  account: RequestDetailData['account'];
  clientHref: (accountId: number) => string;
  admin: boolean;
  snapshot: RequestSnapshot;
  accountQuery: string;
  matches: OfficeAccount[];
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
                  href={clientHref(account.id)}
                >
                  {account.name || account.email} (№{account.id})
                </Link>
                {account.name && <span>{account.email}</span>}
                {account.phone && <span>{account.phone}</span>}
              </div>
              {admin && (
                <div className="action-row">
                  <OfficeActionDialog
                    title="Перенести доступ в другой кабинет"
                    label="Перенести доступ"
                  >
                    <RequestAccountForm
                      key={account.id}
                      snapshot={snapshot}
                      commandKey={randomUUID()}
                      requestContact={{
                        name: request.name,
                        phone: request.phone,
                      }}
                      initialQuery={accountQuery}
                      replacement={{ currentId: account.id }}
                    />
                  </OfficeActionDialog>
                  <OfficeActionDialog
                    title="Закрыть доступ из кабинета"
                    label="Отозвать доступ"
                    variant="danger"
                  >
                    <OfficeForm
                      action={unlinkRequestAccount}
                      submit="Отвязать аккаунт"
                      destructive
                      confirmation="Прежний аккаунт потеряет доступ к заявке. Действующие приглашения на отзыв будут отозваны."
                    >
                      <Hidden fields={{ ...snapshot, operation: 'unlink' }} />
                      <Field
                        name="reason"
                        label="Причина отвязки"
                        required
                        maxLength={500}
                      />
                    </OfficeForm>
                  </OfficeActionDialog>
                </div>
              )}
            </>
          ) : (
            <>
              {matches.length > 1 && (
                <p className="office-muted">
                  По телефону найдено несколько аккаунтов. Сверьте данные с
                  клиентом и выберите нужный.
                </p>
              )}
              <RequestAccountForm
                key={`${request.id}:${matches.length === 1 ? matches[0].id : ''}`}
                snapshot={snapshot}
                commandKey={randomUUID()}
                requestContact={{ name: request.name, phone: request.phone }}
                initialQuery={accountQuery}
                suggestedAccount={matches.length === 1 ? matches[0] : undefined}
              />
            </>
          )}
        </div>
      </Panel>
    </RequestAccountRegion>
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
                    destructive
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
