import { Router } from 'express';
import { uuidParam } from '../../http/common.js';
import type { ProductResponse } from './products.contracts.js';
import type { ProductsService } from './products.service.js';

/**
 * GET /products/:productId  -> ProductResponse (from the upstream Products API, price in cents)
 */
export function productRoutes(service: ProductsService): Router {
  const router = Router();

  router.get('/products/:productId', async (request, response) => {
    const body: ProductResponse = await service.getProduct(
      uuidParam.parse(request.params.productId),
    );
    response.json(body);
  });

  return router;
}
