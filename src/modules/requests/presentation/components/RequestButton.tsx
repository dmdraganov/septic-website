'use client';

import { ArrowRight } from 'lucide-react';
import type { ComponentProps } from 'react';
import { useRequest } from '../hooks/useRequest';

export function RequestButton({
  topic,
  model,
  arrow = true,
  children = 'Подобрать септик',
  className = 'button',
  onClick,
  ...props
}: ComponentProps<'button'> & {
  topic?: string;
  model?: string;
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
        if (!event.defaultPrevented) openRequest(topic, model);
      }}
    >
      {children}
      {arrow ? <ArrowRight aria-hidden="true" /> : null}
    </button>
  );
}
