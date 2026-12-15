import type { Cents } from './money.js';

export type CustomerId = string;
export type ProductId = string;
export type PurchaseId = string;
export type RefundId = string;

/** Who initiated a change. 'system' for workers; a CS rep id for the internal UI. */
export type Actor = string;

export interface Address {
  line1: string;
  line2?: string;
  city: string;
  postalCode: string;
  state: string;
  country: string;
}

export interface CreditAccount {
  customerId: CustomerId;
  balanceCents: Cents;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

export const LedgerEntryType = {
  Grant: 'GRANT',
  Deduction: 'DEDUCTION',
  PurchaseDebit: 'PURCHASE_DEBIT',
  Refund: 'REFUND',
} as const;
export type LedgerEntryType = (typeof LedgerEntryType)[keyof typeof LedgerEntryType];

/** Append-only. amountCents is signed: positive = credit to customer, negative = debit. */
export interface CreditLedgerEntry {
  id: string;
  customerId: CustomerId;
  type: LedgerEntryType;
  amountCents: Cents;
  balanceAfterCents: Cents;
  reason: string;
  actor: Actor;
  purchaseId: PurchaseId | null;
  refundId: RefundId | null;
  idempotencyKey: string;
  createdAt: Date;
}

export const PurchaseStatus = {
  /** Credit debited, shipment not yet confirmed. */
  PendingShipment: 'PENDING_SHIPMENT',
  Shipped: 'SHIPPED',
  /** Shipment retries exhausted; purchase is auto-refunded. */
  ShipmentFailed: 'SHIPMENT_FAILED',
  PartiallyRefunded: 'PARTIALLY_REFUNDED',
  Refunded: 'REFUNDED',
} as const;
export type PurchaseStatus = (typeof PurchaseStatus)[keyof typeof PurchaseStatus];

export interface Purchase {
  id: PurchaseId;
  customerId: CustomerId;
  productId: ProductId;
  productSku: string;
  productName: string;
  unitPriceCents: Cents;
  quantity: number;
  totalCents: Cents;
  refundedCents: Cents;
  status: PurchaseStatus;
  shippingAddress: Address;
  shipmentId: string | null;
  idempotencyKey: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface PurchaseEvent {
  id: string;
  purchaseId: PurchaseId;
  fromStatus: PurchaseStatus | null;
  toStatus: PurchaseStatus;
  detail: Record<string, unknown> | null;
  createdAt: Date;
}

export interface Refund {
  id: RefundId;
  purchaseId: PurchaseId;
  amountCents: Cents;
  reason: string;
  actor: Actor;
  idempotencyKey: string;
  createdAt: Date;
}

export const ShipmentJobStatus = {
  Pending: 'PENDING',
  Succeeded: 'SUCCEEDED',
  Failed: 'FAILED',
} as const;
export type ShipmentJobStatus = (typeof ShipmentJobStatus)[keyof typeof ShipmentJobStatus];

export interface ShipmentJob {
  id: string;
  purchaseId: PurchaseId;
  status: ShipmentJobStatus;
  attempts: number;
  lastError: string | null;
  nextAttemptAt: Date;
  createdAt: Date;
  updatedAt: Date;
}
