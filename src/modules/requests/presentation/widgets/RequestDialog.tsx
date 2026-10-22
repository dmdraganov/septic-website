'use client';

import { useId } from 'react';
import { Modal } from '@/shared/presentation/components/Modal';
import { useRequest } from '../hooks/useRequest';
import { getRequestTitle } from '../lib/request-title';
import { RequestForm } from './RequestForm';

export function RequestDialog({ open }: { open: boolean }) {
  const { draft, status, closeRequest } = useRequest();
  const descriptionId = useId();
  const isSuccess = status === 'success';
  const title = getRequestTitle(draft);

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
