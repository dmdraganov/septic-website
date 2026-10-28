'use client';

import { useId } from 'react';
import { Modal } from '@/shared/presentation/components/Modal';
import { useRequest } from '../hooks/useRequest';
import { REQUEST_TOPICS } from '../../../domain/request-topic';
import type { RequestTopic } from '../../../infra/models/request-topic';
import type { RequestDraft } from '../model/request';
import { RequestForm } from './RequestForm';

function getRequestTitle(
  { topicId, productId }: RequestDraft,
  topics: RequestTopic[]
): string {
  const topicCode = topics.find(({ id }) => id === topicId)?.code;
  if (topicCode === REQUEST_TOPICS.installation) return 'Заказать монтаж';
  if (topicCode === REQUEST_TOPICS.maintenance) return 'Заказать обслуживание';
  return productId !== null ? 'Оставить заявку' : 'Подобрать септик';
}

export function RequestDialog({ open }: { open: boolean }) {
  const { draft, topics, status, closeRequest } = useRequest();
  const descriptionId = useId();
  const isSuccess = status === 'success';
  const title = getRequestTitle(draft, topics);

  return (
    <Modal
      open={open}
      onClose={closeRequest}
      title={isSuccess ? 'Заявка отправлена' : title}
      descriptionId={isSuccess ? undefined : descriptionId}
      className={isSuccess ? 'request-success-modal' : ''}
    >
      {!isSuccess && (
        <>
          <h2 tabIndex={-1} data-initial-focus>
            {title}
          </h2>
          <p className="muted" id={descriptionId}>
            Расскажите немного о задаче — это поможет подобрать решение.
          </p>
        </>
      )}
      <RequestForm inDialog />
    </Modal>
  );
}
