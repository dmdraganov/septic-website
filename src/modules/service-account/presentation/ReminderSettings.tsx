'use client';

import { LoaderCircle } from 'lucide-react';
import Link from 'next/link';
import { useActionState, useState } from 'react';
import { authPageHref } from '@/modules/auth/presentation/return-to';
import { accountSections } from '@/shared/presentation/data/account-sections';
import { saveReminderPreferences } from './actions';
import styles from './service-dashboard.module.css';

export function ReminderSettings({
  account,
  email,
  verified,
}: {
  account: boolean;
  email: boolean;
  verified: boolean;
}) {
  const [accountChecked, setAccountChecked] = useState(account);
  const [emailChecked, setEmailChecked] = useState(verified && email);
  const [result, submit, pending] = useActionState(
    async (
      _: Awaited<ReturnType<typeof saveReminderPreferences>> | null,
      form: FormData
    ) =>
      saveReminderPreferences({
        account: form.has('account'),
        email: form.has('email'),
      }),
    null
  );
  return (
    <form className={styles.preferences} action={submit} aria-busy={pending}>
      <fieldset className="request-fields" disabled={pending}>
        <legend>Способы получения</legend>
        <label className="consent-control">
          <input
            type="checkbox"
            name="account"
            checked={accountChecked}
            onChange={(event) => setAccountChecked(event.target.checked)}
          />
          В личном кабинете
        </label>
        <label className="consent-control">
          <input
            type="checkbox"
            name="email"
            checked={verified && emailChecked}
            onChange={(event) => setEmailChecked(event.target.checked)}
            disabled={!verified}
            aria-describedby={verified ? undefined : 'reminder-email-help'}
          />
          По электронной почте
        </label>
        {!verified && (
          <p className="caption" id="reminder-email-help">
            Подтвердите почту, чтобы получать письма.
          </p>
        )}
        {result?.ok && (
          <p className="caption" role="status">
            Настройки сохранены.
          </p>
        )}
        {result && !result.ok && (
          <div>
            <p className="field-error" role="alert">
              {result.message}
            </p>
            {'unauthenticated' in result && (
              <Link
                className="text-button"
                href={authPageHref('/login', accountSections.reminders.href)}
              >
                Войти снова
              </Link>
            )}
          </div>
        )}
        <div>
          <button className="button" type="submit" disabled={pending}>
            {pending && (
              <LoaderCircle className="loading-spinner" aria-hidden="true" />
            )}
            {pending ? 'Сохраняем…' : 'Сохранить настройки'}
          </button>
        </div>
      </fieldset>
    </form>
  );
}
