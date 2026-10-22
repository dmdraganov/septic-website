'use client';

import { ArrowRight } from 'lucide-react';
import type { ComponentProps } from 'react';
import { useEnquiry } from '../hooks/useEnquiry';

export function EnquiryButton({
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
  const { openEnquiry } = useEnquiry();
  return (
    <button
      {...props}
      type="button"
      className={className}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) openEnquiry(topic, model);
      }}
    >
      {children}
      {arrow ? <ArrowRight aria-hidden="true" /> : null}
    </button>
  );
}
