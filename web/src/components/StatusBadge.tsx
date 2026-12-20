import { Badge, type BadgeState } from '@clickhouse/click-ui';
import type { ReactElement } from 'react';
import type { PurchaseStatus } from '../api';

// Typed by the API's status union: a new status won't compile until it has a colour here.
const STATE_BY_STATUS: Record<PurchaseStatus, BadgeState> = {
  PENDING_SHIPMENT: 'info',
  SHIPPED: 'success',
  SHIPMENT_FAILED: 'danger',
  PARTIALLY_REFUNDED: 'warning',
  REFUNDED: 'neutral',
};

export function StatusBadge({ status }: { status: PurchaseStatus }): ReactElement {
  return <Badge text={status} state={STATE_BY_STATUS[status]} size="sm" />;
}
