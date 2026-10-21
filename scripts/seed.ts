import type { CreateProductInput } from '@/modules/products/infra/product-management.repo';
import { PRODUCT_DISCHARGE_TYPES } from '@/modules/products/models/discharge-type';
import { loadEnvConfig } from '@next/env';

loadEnvConfig(process.cwd());

const PRODUCTS: CreateProductInput[] = [
  {
    slug: 'septima-3',
    name: 'Септима 3',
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
  },
  {
    slug: 'septima-5',
    name: 'Септима 5',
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
  },
  {
    slug: 'septima-8',
    name: 'Септима 8',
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
  },
];

async function seed() {
  const { productManagementRepository } =
    await import('@/modules/products/infra/product-management.repo');
  Promise.all(
    PRODUCTS.map((product) => productManagementRepository.create(product))
  );
}

seed();
