import { HardHat, Users, Wrench } from 'lucide-react';

export const DEFAULT_TOPIC = 'Подбор септика';

export const startChoices = [
  {
    label: 'Подобрать септик для дома',
    icon: Users,
    topic: DEFAULT_TOPIC,
  },
  {
    label: 'Что учесть при монтаже?',
    icon: HardHat,
    topic: 'Монтаж',
  },
  {
    label: 'Как обслуживать септик?',
    icon: Wrench,
    topic: 'Обслуживание',
  },
];
