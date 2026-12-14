'use client';

import { ArrowRight } from 'lucide-react';
import type { ComponentProps } from 'react';
import { useOpenRequest } from '../hooks/useRequest';
import type { RequestTopicCode } from '../../../domain/request-topic';

type RequestButtonProps = ComponentProps<'button'> & {
  topicCode?: RequestTopicCode;
  productId?: number | null;
};

export function RequestButton({
  arrow = true,
  children = 'Подобрать септик',
  className = 'button',
  preview = false,
  ...props
}: RequestButtonProps & { arrow?: boolean; preview?: boolean }) {
  const content = (
    <>
      {children}
      {arrow && <ArrowRight aria-hidden="true" />}
    </>
  );
  if (preview) {
    return (
      <span className={className} role="button" aria-disabled="true">
        {content}
      </span>
    );
  }
  return (
    <InteractiveRequestButton {...props} className={className}>
      {content}
    </InteractiveRequestButton>
  );
}

function InteractiveRequestButton({
  topicCode,
  productId,
  onClick,
  ...props
}: RequestButtonProps) {
  const openRequest = useOpenRequest();
  return (
    <button
      {...props}
      type="button"
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) openRequest(topicCode, productId);
      }}
    />
  );
}
