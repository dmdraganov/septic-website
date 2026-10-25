import { formatSpec } from '@/shared/presentation/lib/format';
import type { Product } from '@/modules/products/infra/models/product';
import { PRODUCT_DISCHARGE_TYPES } from '@/modules/products/domain/discharge-type';

export function formatProductUsers(product: Product) {
  const { usersMin, usersMax } = product;
  const users = usersMin === usersMax ? usersMax : `${usersMin}–${usersMax}`;
  return formatSpec(users, 'человек');
}

export function formatProductDischarge(product: Product) {
  switch (product.dischargeType) {
    case PRODUCT_DISCHARGE_TYPES.gravity:
      return 'Самотёчный';
    case PRODUCT_DISCHARGE_TYPES.forced:
      return 'Принудительный';
  }
}
