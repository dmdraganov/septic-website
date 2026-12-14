import { getAllProducts } from '@/modules/products/application/catalog/get-all-products';
import { tool } from 'ai';
import z from 'zod';

export const getCatalogTool = (takeSearchSlot: () => boolean) =>
  tool({
    description:
      'Возвращает все опубликованные модели септиков с ценами оборудования, ссылками и основными параметрами. ' +
      'Используй для обзора ассортимента и предварительного подбора по известным условиям. Для подробностей о конкретной модели используй searchProductTool.',
    inputSchema: z.object({}),
    execute: async (_input, { abortSignal }) => {
      abortSignal?.throwIfAborted();
      if (!takeSearchSlot())
        return { error: 'Лимит поисков для ответа исчерпан.' };

      const products = await getAllProducts();
      abortSignal?.throwIfAborted();
      return products.map((product) => ({
        name: product.name,
        price: product.price,
        url: `/products/${product.slug}`,
        usersMin: product.usersMin,
        usersMax: product.usersMax,
        performanceM3PerDay: product.performanceM3PerDay,
        peakFlowL: product.peakFlowL,
        dischargeType: product.dischargeType,
        depthInflowCm: product.depthInflowCm,
      }));
    },
  });
