import type { Product } from '@/modules/products/infra/models/product';
import { PRODUCT_DISCHARGE_TYPES } from '@/modules/products/domain/discharge-type';

type SpecValue = string | number | null | undefined;

const numberFormatter = new Intl.NumberFormat('ru-RU');

export function formatSpec(value: SpecValue, unit?: string): string | null {
  if (value == null || (typeof value === 'number' && !Number.isFinite(value)))
    return null;
  const text =
    typeof value === 'number' ? numberFormatter.format(value) : value.trim();
  if (!text) return null;
  return unit ? `${text}\u00a0${unit}` : text;
}

export function formatPrice(value: number | null | undefined): string {
  return formatSpec(value, '₽') ?? 'Цена уточняется';
}

export function formatProductUsers(
  product: Pick<Product, 'usersMin' | 'usersMax'>
) {
  const { usersMin, usersMax } = product;
  const users = usersMin === usersMax ? usersMax : `${usersMin}–${usersMax}`;
  return formatSpec(users, 'человек');
}

export function formatProductDischarge(
  product: Pick<Product, 'dischargeType'>
) {
  switch (product.dischargeType) {
    case PRODUCT_DISCHARGE_TYPES.gravity:
      return 'Самотёчный';
    case PRODUCT_DISCHARGE_TYPES.forced:
      return 'Принудительный';
  }
}
