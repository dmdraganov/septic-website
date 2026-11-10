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
