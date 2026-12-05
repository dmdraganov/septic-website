export const accountSections = {
  profile: { href: '/account', label: 'Профиль', title: 'Профиль' },
  equipment: {
    href: '/account/equipment',
    label: 'Оборудование',
    title: 'Моё оборудование',
  },
  requests: {
    href: '/account/requests',
    label: 'Обращения',
    title: 'Мои обращения',
  },
  reviews: { href: '/account/reviews', label: 'Отзывы', title: 'Мои отзывы' },
  reminders: {
    href: '/account/reminders',
    label: 'Напоминания',
    title: 'Напоминания',
  },
} as const;

const accountLinks = Object.values(accountSections);
const officeLink = { href: '/admin', label: 'Рабочая панель' };

export function canShowOfficeLink(role: string | undefined) {
  return role === 'admin' || role === 'manager';
}

export function getAccountNavigationLinks(
  pathname: string,
  showOfficeLink: boolean
) {
  const currentHref =
    pathname === '/account/service'
      ? accountSections.equipment.href
      : pathname.startsWith(`${accountSections.reviews.href}/`)
        ? accountSections.requests.href
        : pathname;
  const links = showOfficeLink ? [...accountLinks, officeLink] : accountLinks;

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
