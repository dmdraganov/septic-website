import {
  REQUEST_TOPICS,
  type RequestTopicCode,
} from '@/modules/requests/domain/request-topic';
import type { reviewsTable } from '@/shared/infra/db/schema';
import { PRODUCT_SLUGS } from './products';

type ReviewSeed = {
  submissionId: string;
  productSlug: (typeof PRODUCT_SLUGS)[keyof typeof PRODUCT_SLUGS];
  topic: RequestTopicCode;
  status: NonNullable<(typeof reviewsTable.$inferInsert)['status']>;
  name: string;
  file: string;
  text: string;
  legacyRequest?: { text: string; phone: string };
};

export const REVIEWS: readonly ReviewSeed[] = [
  {
    submissionId: '9ef53acd-2d35-427c-bf52-b7aebab6e4e1',
    productSlug: PRODUCT_SLUGS.tanos5,
    topic: REQUEST_TOPICS.selection,
    status: 'accepted',
    name: 'Александр',
    file: 'alexander.webp',
    text: 'На консультации сравнили два варианта отвода воды и объяснили, какой подойдёт для нашего участка.',
  },
  {
    submissionId: '990a6e4c-c073-478d-ba01-4c3ad73274d5',
    productSlug: PRODUCT_SLUGS.tanos3,
    topic: REQUEST_TOPICS.selection,
    status: 'accepted',
    name: 'Ольга',
    file: 'olga.webp',
    text: 'Помогли подобрать модель для дачи, где мы живём летом. Заранее рассказали, как подготовить её к зиме.',
  },
  {
    submissionId: '76d0af0f-f806-4a21-9733-b6fda4b03bb0',
    productSlug: PRODUCT_SLUGS.tanos8,
    topic: REQUEST_TOPICS.selection,
    status: 'accepted',
    name: 'Андрей',
    file: 'andrey.webp',
    text: 'У нас узкий проезд к участку. Менеджер уточнил размеры и предложил место, куда сможет подъехать техника.',
  },
  {
    submissionId: '5391b501-a8a2-4d1c-abca-fd96a3839e0c',
    productSlug: PRODUCT_SLUGS.tanos5,
    topic: REQUEST_TOPICS.selection,
    status: 'accepted',
    name: 'Марина',
    file: 'marina.webp',
    text: 'Получили смету с отдельными строками за оборудование, доставку и монтаж. Было понятно, какие работы входят в цену.',
  },
  {
    submissionId: 'a7d4a3bb-f76f-4869-bcd8-ae66ccec5ebc',
    productSlug: PRODUCT_SLUGS.tanos3,
    topic: REQUEST_TOPICS.selection,
    status: 'accepted',
    name: 'Дмитрий',
    file: 'dmitry.webp',
    text: 'Подбирали септик для дома на троих. Уточнили расход воды и объяснили, почему нам хватит компактной модели.',
  },
  {
    submissionId: '4bf92c7e-dc3d-4c75-bf2a-600e162a96dc',
    productSlug: PRODUCT_SLUGS.tanos3,
    topic: REQUEST_TOPICS.purchase,
    status: 'accepted',
    name: 'Анна',
    file: 'elena.webp',
    text: 'Помогли выбрать модель и объяснили порядок монтажа.',
    legacyRequest: {
      text: 'Демо · Подтверждённая покупка',
      phone: '+70000000003',
    },
  },
  {
    submissionId: '6a5fcc54-60b0-4b6a-9b51-03f3234da133',
    productSlug: PRODUCT_SLUGS.tanos3,
    topic: REQUEST_TOPICS.installation,
    status: 'new',
    name: 'Анна',
    file: 'marina.webp',
    text: 'Монтаж завершили вовремя. Показали, как пользоваться установкой.',
    legacyRequest: {
      text: 'Демо · Монтаж и пусконаладка',
      phone: '+70000000003',
    },
  },
  {
    submissionId: '4571a028-ea4e-4e1b-8b67-8f5952929c5b',
    productSlug: PRODUCT_SLUGS.tanos5,
    topic: REQUEST_TOPICS.maintenance,
    status: 'rejected',
    name: 'Илья',
    file: 'dmitry.webp',
    text: 'Отзыв отправлен повторно после обслуживания.',
    legacyRequest: {
      text: 'Демо · Плановое обслуживание выполнено',
      phone: '+70000000004',
    },
  },
];
