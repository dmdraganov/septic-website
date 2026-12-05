import type { CreateProductDto } from '@/modules/products/infra/models/product';
import { PRODUCT_DISCHARGE_TYPES } from '@/modules/products/domain/discharge-type';

type CreateProductWithImages = CreateProductDto & {
  images: { file: string; alt: string }[];
};

export const PRODUCT_SLUGS = {
  tanos3: 'tanos-3',
  tanos5: 'tanos-5',
  tanos8: 'tanos-8',
} as const;

export const PRODUCTS: CreateProductWithImages[] = [
  {
    slug: PRODUCT_SLUGS.tanos3,
    name: 'ТАНОС 3',
    summary: 'Компактное решение для дачи',
    description:
      'Компактная модель для небольшого загородного дома. Подойдёт для семьи, которая проводит за городом выходные или живёт на даче сезонно. Перед выбором уточним расход воды и условия участка.',
    price: '89000',
    heightMm: 2000,
    widthMm: 1000,
    lengthMm: 1000,
    usersMin: 1,
    usersMax: 3,
    weightKg: 95,
    performanceM3PerDay: 0.6,
    peakFlowL: 180,
    dischargeType: PRODUCT_DISCHARGE_TYPES.gravity,
    energyConsumptionKwtPerDay: 1.2,
    depthInflowCm: 60,
    images: [
      {
        file: 'bff37832-ee78-47bf-a612-720ebf1ab931.webp',
        alt: 'Септик ТАНОС 3',
      },
      {
        file: 'production-team.webp',
        alt: 'Работа с моделью ТАНОС 3 в мастерской',
      },
      {
        file: 'installation-hero.webp',
        alt: 'Пример монтажа модели ТАНОС 3 на участке',
      },
    ],
  },
  {
    slug: PRODUCT_SLUGS.tanos5,
    name: 'ТАНОС 5',
    summary: 'Для повседневной жизни за городом',
    description:
      'Модель для дома с постоянным проживанием семьи. Производительность рассчитана на повседневное использование кухни, душа и другой домашней сантехники. При подборе учтём количество приборов и одновременный расход воды.',
    price: '112000',
    heightMm: 2200,
    widthMm: 1200,
    lengthMm: 1200,
    usersMin: 3,
    usersMax: 5,
    weightKg: 130,
    performanceM3PerDay: 1,
    peakFlowL: 250,
    dischargeType: PRODUCT_DISCHARGE_TYPES.gravity,
    energyConsumptionKwtPerDay: 1.5,
    depthInflowCm: 60,
    images: [
      {
        file: 'bff37832-ee78-47bf-a612-720ebf1ab931.webp',
        alt: 'Септик ТАНОС 5',
      },
    ],
  },
  {
    slug: PRODUCT_SLUGS.tanos8,
    name: 'ТАНОС 8',
    // summary: 'Для большой семьи и гостей'
    description:
      'Решение для просторного дома и большой семьи. Принудительный отвод позволяет направлять воду с помощью насоса. Место отвода и комплектацию согласуем после знакомства с участком.',
    price: '149000',
    heightMm: 2400,
    widthMm: 1400,
    lengthMm: 1400,
    usersMin: 5,
    usersMax: 8,
    weightKg: 175,
    performanceM3PerDay: 1.6,
    peakFlowL: 400,
    dischargeType: PRODUCT_DISCHARGE_TYPES.forced,
    energyConsumptionKwtPerDay: 2,
    depthInflowCm: 60,
    images: [
      {
        file: 'bff37832-ee78-47bf-a612-720ebf1ab931.webp',
        alt: 'Септик ТАНОС 8',
      },
    ],
  },
];
