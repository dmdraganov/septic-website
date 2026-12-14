import { REQUEST_TOPICS } from '@/modules/requests/domain/request-topic';
import type { CreateRequestTopicDto } from '@/modules/requests/infra/models/request-topic';

export const REQUEST_TOPIC_SEEDS = [
  { code: REQUEST_TOPICS.selection, name: 'Подбор септика' },
  { code: REQUEST_TOPICS.purchase, name: 'Покупка септика' },
  { code: REQUEST_TOPICS.installation, name: 'Монтаж' },
  { code: REQUEST_TOPICS.maintenance, name: 'Обслуживание' },
  { code: REQUEST_TOPICS.other, name: 'Другой вопрос' },
] satisfies CreateRequestTopicDto[];
