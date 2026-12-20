import { Badge, type BadgeState } from '@clickhouse/click-ui';
import type { ReactElement } from 'react';
import type { LedgerEntryType } from '../api';

// One colour per ledger entry type, so a rep can scan money in and out at a glance.
// Typed by the API's union: a new entry type won't compile until it has a colour here.
const STATE_BY_TYPE: Record<LedgerEntryType, BadgeState> = {
  GRANT: 'success', // green: credit added by a rep
  REFUND: 'warning', // yellow: credit returned for a purchase
  PURCHASE_DEBIT: 'info', // blue: credit spent on a purchase
  DEDUCTION: 'danger', // red: credit removed by a rep
};

export function LedgerTypeBadge({ type }: { type: LedgerEntryType }): ReactElement {
  return <Badge text={type} state={STATE_BY_TYPE[type]} size="sm" />;
}
