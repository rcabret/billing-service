import { Router } from 'express';
import { uuidParam } from '../../http/common.js';
import type { GetCustomerResponse } from '../../integrations/types.js';
import type { CustomerResponse } from './customers.contracts.js';
import type { CustomersService } from './customers.service.js';

/**
 * GET /customers/:customerId  -> CustomerResponse (from the upstream Customers API)
 */
export function customerRoutes(service: CustomersService): Router {
  const router = Router();

  router.get('/customers/:customerId', async (request, response) => {
    const customer = await service.getCustomer(uuidParam.parse(request.params.customerId));
    response.json(toCustomerResponse(customer));
  });

  return router;
}

function toCustomerResponse(customer: GetCustomerResponse): CustomerResponse {
  return {
    id: customer.id,
    name: customer.name,
    email: customer.email,
    shippingAddress: customer.shippingAddress,
  };
}
