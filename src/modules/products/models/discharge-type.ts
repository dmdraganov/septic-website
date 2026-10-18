import z from 'zod';

export const PRODUCT_DISCHARGE_TYPES = {
  gravity: 'gravity',
  forced: 'forced',
} as const;

export const productDischargeTypeSchema = z.enum([
  PRODUCT_DISCHARGE_TYPES.forced,
  PRODUCT_DISCHARGE_TYPES.gravity,
]);

export type ProductDischargeType =
  (typeof PRODUCT_DISCHARGE_TYPES)[keyof typeof PRODUCT_DISCHARGE_TYPES];
