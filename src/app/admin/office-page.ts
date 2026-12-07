import { notFound, redirect } from 'next/navigation';
import { getSessionUser } from '@/modules/auth/presentation/http-session';
import { authPageHref } from '@/modules/auth/presentation/return-to';
import { integer } from '@/modules/service-account/domain/office-search';
import type { SearchParams } from '@/modules/service-account/presentation/office/search-params';

export type OfficePageProps = { searchParams: Promise<SearchParams> };

export type OfficeItemPageProps<Params> = OfficePageProps & {
  params: Promise<Params>;
};

export async function requireOfficePage(
  segments: string[],
  searchParams: Promise<SearchParams>,
  access: 'staff' | 'admin' = 'staff'
) {
  const [query, user] = await Promise.all([searchParams, getSessionUser()]);
  if (!user) {
    const path = ['/admin', ...segments.map(encodeURIComponent)].join('/');
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (typeof value === 'string') search.set(key, value);
    }
    redirect(authPageHref('/login', search.size ? `${path}?${search}` : path));
  }

  const admin = user.role.name === 'admin';
  if (!admin && (access === 'admin' || user.role.name !== 'manager')) {
    notFound();
  }

  return { actorId: user.id, admin, query };
}

export function requireOfficeId(value: string) {
  const id = integer(value);
  if (!id) notFound();
  return id;
}
