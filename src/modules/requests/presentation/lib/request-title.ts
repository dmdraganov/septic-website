import type { Draft } from '../model/request';

export function getRequestTitle({ topic, model }: Draft): string {
  if (topic === 'Монтаж') return 'Заказать монтаж';
  if (topic === 'Обслуживание') return 'Заказать обслуживание';
  return model ? 'Оставить заявку' : 'Подобрать септик';
}
