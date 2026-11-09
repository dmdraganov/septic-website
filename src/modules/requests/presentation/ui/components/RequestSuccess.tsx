'use client';

import { useEffect, useRef } from 'react';
import { FormResult } from '@/shared/presentation/components/forms/FormResult';
import { useRequestDispatch } from '../hooks/useRequest';
import { resetRequest } from '../lib/request-store';

export function RequestSuccess({ inDialog }: { inDialog: boolean }) {
  const dispatch = useRequestDispatch();
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    heading.current?.focus();
  }, []);

  function returnToSite() {
    dispatch(resetRequest());
    if (!inDialog) {
      requestAnimationFrame(() => {
        document.getElementById('main-content')?.focus({ preventScroll: true });
      });
    }
  }

  return (
    <FormResult
      title="Заявка отправлена"
      heading={inDialog ? 'h2' : 'h3'}
      headingRef={heading}
      announce
    >
      <p>Мы свяжемся с вами по указанному телефону и обсудим вашу задачу.</p>
      <button type="button" className="button wide" onClick={returnToSite}>
        Вернуться на сайт
      </button>
    </FormResult>
  );
}
