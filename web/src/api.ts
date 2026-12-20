// Response/request shapes come straight from the API's contracts (`import type` is erased at build
// time), so a renamed field breaks this app's typecheck instead of failing at runtime.
import type { LedgerEntryType, PurchaseStatus } from '../../src/domain/entities.js';
import type { ErrorResponse, ListResponse } from '../../src/http/common.js';
import type {
  BalanceCheckResponse,
  CreditAdjustmentRequest,
  CreditAdjustmentResponse,
  CreditBalanceResponse,
  LedgerEntryResponse,
} from '../../src/modules/credits/credits.contracts.js';
import type { CustomerResponse } from '../../src/modules/customers/customers.contracts.js';
import type { ProductResponse } from '../../src/modules/products/products.contracts.js';
import type {
  CreatePurchaseRequest,
  PurchaseEventResponse,
  PurchaseResponse,
} from '../../src/modules/purchases/purchases.contracts.js';
import type {
  CreateRefundRequest,
  RefundResponse,
} from '../../src/modules/refunds/refunds.contracts.js';

export type {
  BalanceCheckResponse,
  CreditBalanceResponse,
  CustomerResponse,
  LedgerEntryResponse,
  LedgerEntryType,
  ProductResponse,
  PurchaseEventResponse,
  PurchaseResponse,
  PurchaseStatus,
  RefundResponse,
};

/** An error response from the API, carrying its `{ error: { code, message } }` body. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

/** Who is acting: sent as `x-initiated-by` so the ledger and refunds record the rep. */
export type Initiator = string;

const LIST_LIMIT = 100;

async function request<T>(
  path: string,
  write?: { body: unknown; initiatedBy: Initiator },
): Promise<T> {
  const response = await fetch(
    `/api${path}`,
    write
      ? {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            // A fresh key per submit. Forms disable their button while a request is in flight,
            // so a double-click can't send the same action twice.
            'idempotency-key': crypto.randomUUID(),
            'x-initiated-by': write.initiatedBy,
          },
          body: JSON.stringify(write.body),
        }
      : undefined,
  );
  const body: unknown = await response.json();
  if (!response.ok) {
    const { error } = body as ErrorResponse;
    throw new ApiError(response.status, error.code, error.message);
  }
  // Trusted cast: the API validates and shapes its own responses.
  return body as T;
}

async function list<T>(path: string): Promise<T[]> {
  const { items } = await request<ListResponse<T>>(`${path}?limit=${LIST_LIMIT}`);
  return items;
}

export const api = {
  getCustomer: (id: string): Promise<CustomerResponse> => request(`/customers/${id}`),
  getProduct: (id: string): Promise<ProductResponse> => request(`/products/${id}`),

  getBalance: (customerId: string): Promise<CreditBalanceResponse> =>
    request(`/customers/${customerId}/credits/balance`),
  verifyBalance: (customerId: string): Promise<BalanceCheckResponse> =>
    request(`/customers/${customerId}/credits/verify`),
  listLedger: (customerId: string): Promise<LedgerEntryResponse[]> =>
    list(`/customers/${customerId}/credits/ledger`),
  adjustCredits: (
    customerId: string,
    kind: 'grants' | 'deductions',
    body: CreditAdjustmentRequest,
    initiatedBy: Initiator,
  ): Promise<CreditAdjustmentResponse> =>
    request(`/customers/${customerId}/credits/${kind}`, { body, initiatedBy }),

  listPurchases: (): Promise<PurchaseResponse[]> => list('/purchases'),
  listCustomerPurchases: (customerId: string): Promise<PurchaseResponse[]> =>
    list(`/customers/${customerId}/purchases`),
  getPurchase: (id: string): Promise<PurchaseResponse> => request(`/purchases/${id}`),
  listPurchaseEvents: (id: string): Promise<PurchaseEventResponse[]> =>
    list(`/purchases/${id}/events`),
  createPurchase: (
    body: CreatePurchaseRequest,
    initiatedBy: Initiator,
  ): Promise<PurchaseResponse> => request('/purchases', { body, initiatedBy }),

  listRefunds: (purchaseId: string): Promise<RefundResponse[]> =>
    list(`/purchases/${purchaseId}/refunds`),
  createRefund: (
    purchaseId: string,
    body: CreateRefundRequest,
    initiatedBy: Initiator,
  ): Promise<RefundResponse> => request(`/purchases/${purchaseId}/refunds`, { body, initiatedBy }),
};
