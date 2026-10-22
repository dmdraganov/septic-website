import type { Product } from '@/modules/products/presentation/model/product';

export const products: Product[] = [
  {
    slug: 'septima-3',
    name: 'Септима 3',
    users: '1–3',
    capacity: '0,6',
    drainage: 'Самотёчный',
    price: 89000,
    summary: 'Компактное решение для дачи',
    description:
      'Компактная модель для небольшого загородного дома. Подойдёт для семьи, которая проводит за городом выходные или живёт на даче сезонно. Перед выбором уточним расход воды и условия участка.',
    peak: 180,
    height: 2000,
    width: 1000,
    length: 1000,
    weight: 95,
    energy: '1,2',
    pipe: 600,
    visible: true,
  },
  {
    slug: 'septima-5',
    name: 'Септима 5',
    users: '3–5',
    capacity: '1,0',
    drainage: 'Самотёчный',
    price: 112000,
    summary: 'Для повседневной жизни за городом',
    description:
      'Модель для дома с постоянным проживанием семьи. Производительность рассчитана на повседневное использование кухни, душа и другой домашней сантехники. При подборе учтём количество приборов и одновременный расход воды.',
    peak: 250,
    height: 2200,
    width: 1200,
    length: 1200,
    weight: 130,
    energy: '1,5',
    pipe: 600,
    visible: true,
  },
  {
    slug: 'septima-8',
    name: 'Септима 8',
    users: '5–8',
    capacity: '1,6',
    drainage: 'Принудительный',
    price: 149000,
    summary: 'Для большой семьи и гостей',
    description:
      'Решение для просторного дома и большой семьи. Принудительный отвод позволяет направлять воду с помощью насоса. Место отвода и комплектацию согласуем после знакомства с участком.',
    peak: 400,
    height: 2400,
    width: 1400,
    length: 1400,
    weight: 175,
    energy: '2,0',
    pipe: 600,
    visible: true,
  },
];

export const availableProducts = products.filter((model) => model.visible);
