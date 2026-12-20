import type { CustomerId } from '../../domain/entities.js';
import { NotFoundError } from '../../domain/errors.js';
import type { CustomersClient } from '../../integrations/customers/customers-client.js';
import type { GetCustomerResponse } from '../../integrations/types.js';

/** Read-only view of the upstream Customers API (owned by another team; nothing is stored). */
export class CustomersService {
  constructor(private readonly customers: CustomersClient) {}

  async getCustomer(customerId: CustomerId): Promise<GetCustomerResponse> {
    const customer = await this.customers.getCustomer(customerId);
    if (!customer) throw new NotFoundError(`Customer ${customerId} not found`);
    return customer;
  }
}
