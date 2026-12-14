'use client';

import { useId } from 'react';
import { usePathname } from 'next/navigation';
import { Modal } from '@/shared/presentation/components/Modal';
import { isAccountPath } from '@/shared/presentation/data/account-sections';
import {
  useRequestDispatch,
  useRequestSelector,
  useRequestTopics,
} from '../hooks/useRequest';
import { requestActions } from '../lib/request-state';
import { REQUEST_TOPICS } from '../../../domain/request-topic';
import type { RequestTopic } from '../../../infra/models/request-topic';
import type { RequestDraft } from '../model/request';
import { RequestForm } from './RequestForm';
import requestStyles from '../styles/request.module.css';

function getRequestTitle(
  topicId: RequestDraft['topicId'],
  productId: RequestDraft['productId'],
  topics: RequestTopic[],
  defaultTitle: string
): string {
  const topicCode = topics.find(({ id }) => id === topicId)?.code;
  if (topicCode === REQUEST_TOPICS.installation) return 'Заказать монтаж';
  if (topicCode === REQUEST_TOPICS.maintenance) return 'Заказать обслуживание';
  return productId !== null ? 'Оставить заявку' : defaultTitle;
}

export function RequestDialog() {
  const dispatch = useRequestDispatch();
  const inAccount = isAccountPath(usePathname());
  const topics = useRequestTopics();
  const open = useRequestSelector((state) => state.isOpen);
  const status = useRequestSelector((state) => state.status);
  const topicId = useRequestSelector((state) => state.draft.topicId);
  const productId = useRequestSelector((state) => state.draft.productId);
  const descriptionId = useId();
  const isSuccess = status === 'success';
  const title = getRequestTitle(
    topicId,
    productId,
    topics,
    inAccount ? 'Новая заявка' : 'Подобрать септик'
  );

  return (
    <Modal
      open={open}
      onClose={() => dispatch(requestActions.closed())}
      title={isSuccess ? 'Заявка отправлена' : title}
      showHeading={!isSuccess}
      descriptionId={isSuccess ? undefined : descriptionId}
      className={
        isSuccess
          ? requestStyles.requestSuccessModal
          : requestStyles.requestFormModal
      }
    >
      {isSuccess ? (
        <RequestForm inDialog />
      ) : (
        <div className={requestStyles.requestModalBody}>
          <p
            className={`muted ${requestStyles.requestModalDescription}`}
            id={descriptionId}
          >
            {inAccount
              ? 'Выберите тему и расскажите, чем вам помочь.'
              : 'Расскажите немного о задаче — это поможет подобрать решение.'}
          </p>
          <RequestForm inDialog />
        </div>
      )}
    </Modal>
  );
}
