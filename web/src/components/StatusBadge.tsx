import { Badge, type BadgeState } from '@clickhouse/click-ui';
import type { ReactElement } from 'react';

// Statuses arrive as strings; anything unexpected still renders, just as a neutral badge.
const STATE_BY_STATUS: Record<string, BadgeState> = {
  PENDING_SHIPMENT: 'info',
  SHIPPED: 'success',
  SHIPMENT_FAILED: 'danger',
  PARTIALLY_REFUNDED: 'warning',
  REFUNDED: 'neutral',
};

export function StatusBadge({ status }: { status: string }): ReactElement {
  return <Badge text={status} state={STATE_BY_STATUS[status] ?? 'neutral'} size="sm" />;
}
