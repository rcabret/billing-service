import { Router } from 'express';
import type { Purchase, PurchaseEvent } from '../../domain/entities.js';
import {
  listQuerySchema,
  requireIdempotencyKey,
  uuidParam,
  type ListResponse,
} from '../../http/common.js';
import { getInitiatedBy } from '../../http/initiated-by.js';
import {
  createPurchaseRequestSchema,
  type PurchaseEventResponse,
  type PurchaseResponse,
} from './purchases.contracts.js';
import type { PurchasesService } from './purchases.service.js';

/**
 * POST /purchases                          (Idempotency-Key required) -> 201 PurchaseResponse
 *   A failed shipment is refunded automatically: still 201, with status REFUNDED.
 * GET  /purchases                          -> ListResponse<PurchaseResponse>, all customers, newest first
 * GET  /purchases/:purchaseId              -> PurchaseResponse
 * GET  /purchases/:purchaseId/events       -> ListResponse<PurchaseEventResponse>, oldest first
 * GET  /customers/:customerId/purchases    -> ListResponse<PurchaseResponse>, newest first
 */
export function purchaseRoutes(service: PurchasesService): Router {
  const router = Router();

  router.post('/purchases', async (request, response) => {
    const body = createPurchaseRequestSchema.parse(request.body);
    const purchase = await service.createPurchase({
      ...body,
      initiatedBy: getInitiatedBy(request),
      idempotencyKey: requireIdempotencyKey(request),
    });
    response.status(201).json(toPurchaseResponse(purchase));
  });

  router.get('/purchases', async (request, response) => {
    const purchases = await service.listAllPurchases(listQuerySchema.parse(request.query));
    const body: ListResponse<PurchaseResponse> = { items: purchases.map(toPurchaseResponse) };
    response.json(body);
  });

  router.get('/purchases/:purchaseId', async (request, response) => {
    const purchase = await service.getPurchase(uuidParam.parse(request.params.purchaseId));
    response.json(toPurchaseResponse(purchase));
  });

  router.get('/purchases/:purchaseId/events', async (request, response) => {
    const events = await service.getPurchaseHistory(uuidParam.parse(request.params.purchaseId));
    const body: ListResponse<PurchaseEventResponse> = { items: events.map(toEventResponse) };
    response.json(body);
  });

  router.get('/customers/:customerId/purchases', async (request, response) => {
    const customerId = uuidParam.parse(request.params.customerId);
    const purchases = await service.listPurchases(customerId, listQuerySchema.parse(request.query));
    const body: ListResponse<PurchaseResponse> = { items: purchases.map(toPurchaseResponse) };
    response.json(body);
  });

  return router;
}

function toPurchaseResponse(purchase: Purchase): PurchaseResponse {
  return {
    id: purchase.id,
    customerId: purchase.customerId,
    productId: purchase.productId,
    productSku: purchase.productSku,
    productName: purchase.productName,
    unitPriceCents: purchase.unitPriceCents,
    quantity: purchase.quantity,
    totalCents: purchase.totalCents,
    refundedCents: purchase.refundedCents,
    status: purchase.status,
    shippingAddress: purchase.shippingAddress,
    shipmentId: purchase.shipmentId,
    initiatedBy: purchase.initiatedBy,
    createdAt: purchase.createdAt.toISOString(),
    updatedAt: purchase.updatedAt.toISOString(),
  };
}

function toEventResponse(event: PurchaseEvent): PurchaseEventResponse {
  return {
    fromStatus: event.fromStatus,
    toStatus: event.toStatus,
    detail: event.detail,
    createdAt: event.createdAt.toISOString(),
  };
}
