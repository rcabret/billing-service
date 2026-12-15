/** Thrown by every unimplemented stub. Delete once the function has a body. */
export class NotImplementedError extends Error {
  constructor(what: string) {
    super(`Not implemented: ${what}`);
    this.name = 'NotImplementedError';
  }
}

/** Base for errors that map to a client-facing HTTP status. */
export abstract class DomainError extends Error {
  abstract readonly httpStatus: number;
  abstract readonly code: string;
}

export class NotFoundError extends DomainError {
  readonly httpStatus = 404;
  readonly code = 'NOT_FOUND';
}

export class ValidationError extends DomainError {
  readonly httpStatus = 400;
  readonly code = 'VALIDATION_ERROR';
}

export class InsufficientCreditError extends DomainError {
  readonly httpStatus = 409;
  readonly code = 'INSUFFICIENT_CREDIT';
}

export class RefundExceedsPurchaseError extends DomainError {
  readonly httpStatus = 409;
  readonly code = 'REFUND_EXCEEDS_PURCHASE';
}

export class InvalidTransitionError extends DomainError {
  readonly httpStatus = 409;
  readonly code = 'INVALID_STATUS_TRANSITION';
}

export class IdempotencyConflictError extends DomainError {
  readonly httpStatus = 409;
  readonly code = 'IDEMPOTENCY_CONFLICT';
}

/** An upstream (Customers/Products/Shipments) call failed. */
export class UpstreamError extends DomainError {
  readonly httpStatus = 502;
  readonly code = 'UPSTREAM_ERROR';
  constructor(
    message: string,
    readonly upstream: 'customers' | 'products' | 'shipments',
  ) {
    super(message);
  }
}
