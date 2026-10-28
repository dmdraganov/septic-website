'use client';

import { ArrowRight } from 'lucide-react';
import type { ComponentProps } from 'react';
import { useRequest } from '../hooks/useRequest';
import type { RequestTopicCode } from '../../../domain/request-topic';

export function RequestButton({
  topicCode,
  productId,
  arrow = true,
  children = 'Подобрать септик',
  className = 'button',
  onClick,
  ...props
}: ComponentProps<'button'> & {
  topicCode?: RequestTopicCode;
  productId?: number | null;
  arrow?: boolean;
}) {
  const { openRequest } = useRequest();
  return (
    <button
      {...props}
      type="button"
      className={className}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) openRequest(topicCode, productId);
      }}
    >
      {children}
      {arrow ? <ArrowRight aria-hidden="true" /> : null}
    </button>
  );
}
