import { Badge, type BadgeState } from '@clickhouse/click-ui';
import type { ReactElement } from 'react';

// One colour per ledger entry type, so a rep can scan money in and out at a glance.
const STATE_BY_TYPE: Record<string, BadgeState> = {
  GRANT: 'success', // green: credit added by a rep
  REFUND: 'warning', // yellow: credit returned for a purchase
  PURCHASE_DEBIT: 'info', // blue: credit spent on a purchase
  DEDUCTION: 'danger', // red: credit removed by a rep
};

export function LedgerTypeBadge({ type }: { type: string }): ReactElement {
  return <Badge text={type} state={STATE_BY_TYPE[type] ?? 'neutral'} size="sm" />;
}
