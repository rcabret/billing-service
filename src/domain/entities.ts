import type { Cents, SignedCents } from './money.js';

export type CustomerId = string;
export type ProductId = string;
export type PurchaseId = string;
export type RefundId = string;

/** Who initiated a change. 'system' for automatic actions (e.g. auto-refund); a CS rep id for the internal UI. */
export type Initiator = string;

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

/** Whether each entry type adds to (+1) or takes from (-1) the balance. Callers never pass a sign. */
export const LEDGER_ENTRY_SIGN: Readonly<Record<LedgerEntryType, 1 | -1>> = {
  GRANT: 1,
  REFUND: 1,
  DEDUCTION: -1,
  PURCHASE_DEBIT: -1,
};

/** Append-only. amountCents is signed: positive = credit to customer, negative = debit. */
export interface CreditLedgerEntry {
  id: string;
  customerId: CustomerId;
  type: LedgerEntryType;
  amountCents: SignedCents;
  balanceAfterCents: Cents;
  reason: string;
  initiatedBy: Initiator;
  purchaseId: PurchaseId | null;
  refundId: RefundId | null;
  idempotencyKey: string;
  createdAt: Date;
}

export const PurchaseStatus = {
  /** Credit debited, shipment not yet confirmed. */
  PendingShipment: 'PENDING_SHIPMENT',
  Shipped: 'SHIPPED',
  /** CreateShipment failed; purchase is auto-refunded. */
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
  /** Who placed the purchase (a rep, or 'anonymous'), for the audit trail. */
  initiatedBy: Initiator;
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
  initiatedBy: Initiator;
  idempotencyKey: string;
  createdAt: Date;
}
