import { productImagesTable } from '@/shared/infra/db/schema';
import { createSelectSchema } from 'drizzle-orm/zod';

export const productImageSchema = createSelectSchema(productImagesTable);
