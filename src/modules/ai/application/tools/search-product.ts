import { searchProduct } from '@/modules/products/application/search-product';
import { tool } from 'ai';
import z from 'zod';

export const searchProductTool = tool({
  description: 'Находит актуальную информацию по конкретной модели товара',
  inputSchema: z.object({
    productName: z
      .string()
      .min(1)
      .describe('Название определённой модели товара'),
  }),
  execute: async ({ productName }) => searchProduct(productName),
});
