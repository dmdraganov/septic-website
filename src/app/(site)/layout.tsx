import type { ReactNode } from 'react';
import { connection } from 'next/server';
import { SiteShell } from './_shell/SiteShell';
import './_shell/header.css';
import './_shell/footer.css';
import { getSessionUser } from '@/modules/auth/presentation/http-session';
import { logUnexpectedError } from '@/shared/infra/log-unexpected-error';
import { formatPhoneInput } from '@/shared/presentation/lib/phone-input';

export default async function PublicSiteLayout({
  children,
}: {
  children: ReactNode;
}) {
  await connection();
  const session = await getSessionUser()
    .then((user) => ({ user, unavailable: false }))
    .catch((error: unknown) => {
      logUnexpectedError('site.read_session', error);
      return { user: null, unavailable: true };
    });
  const { user } = session;
  return (
    <SiteShell
      sessionUnavailable={session.unavailable}
      requestContact={
        user
          ? {
              id: user.id,
              name: user.name,
              phone: formatPhoneInput(user.phone),
            }
          : null
      }
    >
      {children}
    </SiteShell>
  );
}
