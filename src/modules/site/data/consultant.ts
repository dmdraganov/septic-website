export type Step = 'start' | 'people' | 'residence' | 'water' | 'done';
export type Profile = Partial<Record<'people' | 'residence' | 'water', string>>;
export type Choice = { label: string; value: string };
export type Reply = {
  text: string;
  step: Step;
  profile: Profile;
  choices: Choice[];
  topic: string;
  summary?: boolean;
};

export const startChoices: Choice[] = [
  { label: 'Подобрать септик для дома', value: 'selection' },
  { label: 'Что учесть при монтаже?', value: 'installation' },
  { label: 'Как обслуживать септик?', value: 'maintenance' },
];

const unknown: Choice = { label: 'Пока не знаю', value: 'Пока не знаю' };
export const stepChoices: Record<Step, Choice[]> = {
  start: startChoices,
  people: ['1–3 человека', '4–5 человек', '6 и больше']
    .map((label) => ({ label, value: label }))
    .concat(unknown),
  residence: ['Постоянно', 'Сезонно', 'По выходным']
    .map((label) => ({ label, value: label }))
    .concat(unknown),
  water: ['Вода близко к поверхности', 'Участок сухой']
    .map((label) => ({ label, value: label }))
    .concat(unknown),
  done: [{ label: 'Что входит в стоимость?', value: 'price' }],
};

export const profileLabels: Record<keyof Profile, string> = {
  people: 'Пользователи',
  residence: 'Проживание',
  water: 'Вода на участке',
};

// Prepared demo replies. Replace this boundary with a server request when an AI
// service is connected; never expose a provider credential in the browser.
export function consultantReply(
  input: string,
  step: Step,
  profile: Profile,
  topic = 'Подбор септика'
): Reply {
  const text = input.trim();
  const base = { profile, topic };
  if (text === 'selection' || /подоб|выбр|выбор/i.test(text)) {
    return {
      ...base,
      topic: 'Подбор септика',
      step: 'people',
      text: 'Начнём с дома. Сколько человек будет пользоваться септиком? Учитывайте тех, кто живёт регулярно, и частых гостей.',
      choices: stepChoices.people,
    };
  }
  if (text === 'installation' || /монтаж|установ/i.test(text)) {
    return {
      ...base,
      topic: 'Монтаж',
      step: 'start',
      text: 'Для обсуждения монтажа нужны условия участка: грунт, уровень грунтовых вод, глубина выхода трубы из дома и место отвода воды. Если чего-то не знаете, это можно уточнить со специалистом.\n\nСтоимость и порядок работ согласуют после знакомства с участком. Можно подготовить заявку на монтаж.',
      choices: [{ label: 'Сначала подобрать септик', value: 'selection' }],
    };
  }
  if (text === 'maintenance' || /обслуж|ремонт/i.test(text)) {
    return {
      ...base,
      topic: 'Обслуживание',
      step: 'start',
      text: 'Для обращения по обслуживанию подготовьте название модели, дату последнего обслуживания и описание того, что изменилось в работе.\n\nПериодичность и состав работ зависят от оборудования и его инструкции. Специалист уточнит их для вашей модели.',
      choices: [{ label: 'Что входит в стоимость?', value: 'price' }],
    };
  }
  if (text === 'price' || /цен|стоим|сколько стоит/i.test(text)) {
    return {
      ...base,
      step: 'done',
      text: 'В каталоге указана цена оборудования. Доставка, монтаж и обслуживание рассчитываются отдельно. Итог зависит от модели, комплектации и условий участка.\n\nТочную сумму подтвердит специалист. В заявке можно указать, какие работы вам нужны.',
      choices: [{ label: 'Подобрать септик', value: 'selection' }],
    };
  }
  const numericPeople =
    step === 'people' && /^\d{1,2}$/.test(text) && Number(text) > 0;
  if (
    (step === 'people' || step === 'residence' || step === 'water') &&
    (stepChoices[step].some((choice) => choice.value === text) || numericPeople)
  ) {
    const next = { ...profile, [step]: numericPeople ? `${text} чел.` : text };
    if (step === 'people') {
      return {
        ...base,
        profile: next,
        step: 'residence',
        text: 'Как вы планируете жить в доме? Это поможет обсудить режим использования оборудования.',
        choices: stepChoices.residence,
      };
    }
    if (step === 'residence') {
      return {
        ...base,
        profile: next,
        step: 'water',
        text: 'Что вы знаете о воде на участке: бывает ли вода близко к поверхности, например весной? Если не уверены, выберите «Пока не знаю».',
        choices: stepChoices.water,
      };
    }
    return {
      ...base,
      profile: next,
      step: 'done',
      summary: true,
      text: 'Вводные собраны. Для выбора модели ещё нужно уточнить расход воды, грунт, глубину трубы и возможность отвода воды.\n\nВы можете перенести эту сводку в заявку: специалист проверит условия и предложит решение.',
      choices: stepChoices.done,
    };
  }
  return {
    ...base,
    step,
    text: 'В демо-режиме доступны подготовленные ответы о подборе, монтаже, обслуживании и стоимости. Выберите вариант ниже или обсудите свой вопрос со специалистом.',
    choices: stepChoices[step],
  };
}

export function profileSummary(profile: Profile): string {
  return (Object.entries(profile) as [keyof Profile, string][])
    .map(([key, value]) => `${profileLabels[key]}: ${value}`)
    .join('\n');
}
