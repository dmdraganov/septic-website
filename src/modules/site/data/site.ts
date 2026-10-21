const installation = '/images/installation-hero.webp';
const production = '/images/production-team.webp';
const product = '/images/septic-product.webp';
export { formatPrice } from './format';

export const images = { installation, production, product };
export const phone = {
  label: '+7 929 911 29 69',
  href: 'tel:+79299112969',
  raw: '+79299112969',
};
export const navigation = [
  { label: 'Продукция', href: '/#products' },
  { label: 'Услуги', href: '/services' },
  { label: 'О компании', href: '/about' },
  { label: 'Контакты', href: '/contacts' },
];
export interface Product {
  slug: string;
  name: string;
  users?: string | null;
  capacity?: string | null;
  drainage?: string | null;
  price?: number | null;
  summary: string;
  description: string;
  peak?: number | null;
  height?: number | null;
  width?: number | null;
  length?: number | null;
  weight?: number | null;
  energy?: string | null;
  pipe?: number | null;
  visible: boolean;
}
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
export const steps = [
  {
    title: 'Обсуждаем задачу',
    text: 'Уточняем особенности участка и ваши потребности.',
  },
  {
    title: 'Подбираем решение',
    text: 'Предлагаем модель и согласовываем состав работ.',
  },
  {
    title: 'Выполняем монтаж',
    text: 'Устанавливаем, подключаем и проверяем систему.',
  },
  {
    title: 'Поддерживаем работу',
    text: 'Объясняем эксплуатацию и помогаем с обслуживанием.',
  },
];
export const faq = [
  {
    question: 'Как выбрать септик по числу пользователей?',
    answer:
      'Учитываем постоянных жильцов, гостей и расход воды. Затем уточняем условия участка — одного числа пользователей недостаточно для выбора.',
  },
  {
    question: 'Чем отличаются способы отвода воды?',
    answer:
      'При самотёчном отводе вода движется за счёт уклона трубы. При принудительном — с помощью насоса. Подходящий вариант зависит от рельефа, уровня грунтовых вод и места отвода. Его определяем при подборе.',
  },
  {
    question: 'Что входит в монтаж?',
    answer:
      'Согласовываем размещение, готовим котлован, устанавливаем оборудование, подключаем трубы и проверяем работу системы. Доставку, земляные работы и дополнительные материалы отдельно указываем в смете.',
  },
  {
    question: 'Как часто нужно обслуживание?',
    answer:
      'Периодичность зависит от модели, нагрузки и режима проживания. После установки объясним порядок ухода и подскажем, какие проверки нужны вашей системе. Если появились необычный шум или запах, свяжитесь с нами.',
  },
  {
    question: 'Что входит в стоимость септика?',
    answer:
      'В каталоге указана стоимость оборудования. Доставка, монтаж и обслуживание рассчитываются отдельно. Итоговую комплектацию и стоимость согласуем до начала работ.',
  },
];
