export const accountHome = { href: '/account', label: 'Личный кабинет' };

export const accountSections = {
  requests: {
    href: '/account/requests',
    label: 'Заявки',
    title: 'Мои заявки',
  },
  reviews: { href: '/account/reviews', label: 'Отзывы', title: 'Мои отзывы' },
  profile: { href: '/account/profile', label: 'Профиль', title: 'Профиль' },
} as const;

const accountLinks = Object.values(accountSections);
export const accountOfficeLink = { href: '/admin', label: 'Рабочая панель' };

export function isAccountPath(pathname: string) {
  return (
    pathname === accountHome.href || pathname.startsWith(`${accountHome.href}/`)
  );
}

export function accountRequestHref(id: number) {
  return `${accountSections.requests.href}?request=${id}#request-${id}`;
}

export function canShowOfficeLink(role: string | undefined) {
  return role === 'admin' || role === 'manager';
}

export function getAccountNavigationLinks(
  pathname: string,
  showOfficeLink: boolean
) {
  const currentHref = pathname.startsWith(`${accountSections.reviews.href}/`)
    ? accountSections.reviews.href
    : pathname;
  const links = showOfficeLink
    ? [...accountLinks, accountOfficeLink]
    : accountLinks;

  return links.map(({ href, label }) => ({
    href,
    label,
    current:
      href === pathname
        ? ('page' as const)
        : href === currentHref
          ? ('location' as const)
          : undefined,
  }));
}
