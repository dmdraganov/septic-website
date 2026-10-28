import { REQUEST_TOPICS } from '@/modules/requests/domain/request-topic';
import { HardHat, Users, Wrench } from 'lucide-react';

export const DEFAULT_TOPIC = REQUEST_TOPICS.selection;

export const startChoices = [
  {
    label: 'Подобрать септик для дома',
    icon: Users,
    topic: DEFAULT_TOPIC,
  },
  {
    label: 'Что учесть при монтаже?',
    icon: HardHat,
    topic: REQUEST_TOPICS.installation,
  },
  {
    label: 'Как обслуживать септик?',
    icon: Wrench,
    topic: REQUEST_TOPICS.maintenance,
  },
];
