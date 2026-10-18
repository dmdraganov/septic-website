import z from 'zod';
import { productDischargeTypeSchema } from './discharge-type';

const unitSchema = z.number().positive();

export const createProductSchema = z.object({
  slug: z
    .string()
    .min(1)
    .regex(/^[a-z0-9-]+$/)
    .optional(),
  name: z.string().min(1).max(100),
  description: z.string().optional(),
  price: unitSchema,
  heightMm: unitSchema,
  widthMm: unitSchema,
  lengthMm: unitSchema,
  usersMin: unitSchema,
  usersMax: unitSchema,
  weightKg: unitSchema,
  performanceM3PerDay: unitSchema,
  peakFlowL: unitSchema,
  dischargeType: productDischargeTypeSchema,
  energyConsumptionKwtPerDay: unitSchema,
  depthInflowCm: unitSchema,
});
