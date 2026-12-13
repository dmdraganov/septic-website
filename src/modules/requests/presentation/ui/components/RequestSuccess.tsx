'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { FormResult } from '@/shared/presentation/components/forms/FormResult';
import {
  accountHome,
  accountRequestHref,
  accountSections,
} from '@/shared/presentation/data/account-sections';
import { useRequestDispatch, useRequestSelector } from '../hooks/useRequest';
import { resetRequest } from '../lib/request-store';

export function RequestSuccess({ inDialog }: { inDialog: boolean }) {
  const dispatch = useRequestDispatch();
  const receipt = useRequestSelector((state) => state.receipt);
  const heading = useRef<HTMLHeadingElement>(null);
  const pathname = usePathname();
  const router = useRouter();
  const inAccount =
    pathname === accountHome.href ||
    pathname.startsWith(`${accountHome.href}/`);
  const canOpenRequest = inAccount && receipt?.inAccount;

  useEffect(() => {
    heading.current?.focus();
  }, []);

  useEffect(() => {
    if (
      pathname === accountHome.href ||
      pathname === accountSections.requests.href
    ) {
      router.refresh();
    }
  }, [pathname, router]);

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
      {receipt && <p>Заявка № {receipt.id}</p>}
      <p>Мы свяжемся с вами по указанному телефону и обсудим вашу задачу.</p>
      {canOpenRequest && (
        <Link
          className="button wide"
          href={accountRequestHref(receipt.id)}
          onNavigate={() => dispatch(resetRequest())}
        >
          Открыть заявку
        </Link>
      )}
      <button
        type="button"
        className={`button wide${canOpenRequest ? 'secondary' : ''}`}
        onClick={returnToSite}
      >
        {inAccount ? 'Вернуться в кабинет' : 'Вернуться на сайт'}
      </button>
    </FormResult>
  );
}
