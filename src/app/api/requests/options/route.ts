import { productCatalogController } from '@/modules/products/presentation/controllers/catalog.controller';
import { requestTopicController } from '@/modules/requests/presentation/controllers/request-topic.controller';
import { logUnexpectedError } from '@/shared/infra/log-unexpected-error';

export async function GET() {
  const headers = { 'Cache-Control': 'no-store' };
  try {
    const [products, topics] = await Promise.all([
      productCatalogController.getAllProducts(),
      requestTopicController.getAll(),
    ]);
    if (topics.length) {
      return Response.json(
        {
          products: products.map(({ id, slug, name }) => ({ id, slug, name })),
          topics,
        },
        { headers }
      );
    }
  } catch (error) {
    const requestId = logUnexpectedError('requests.load_options', error);
    return new Response(null, {
      status: 503,
      headers: { ...headers, 'X-Request-Id': requestId },
    });
  }
  return new Response(null, { status: 503, headers });
}
