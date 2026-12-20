import { Link } from '@clickhouse/click-ui';
import type { ReactElement } from 'react';
import { shortId } from '../format';
import type { Navigate } from '../navigation';

/** A purchase's short id that opens the purchase. The full id shows on hover. */
export function PurchaseLink({
  purchaseId,
  navigate,
}: {
  purchaseId: string;
  navigate: Navigate;
}): ReactElement {
  return (
    <Link
      component="button"
      title={purchaseId}
      onClick={(event) => {
        // Inside a clickable table row: open this purchase, not whatever the row opens.
        event.stopPropagation();
        navigate({ name: 'purchase', purchaseId });
      }}
    >
      {shortId(purchaseId)}
    </Link>
  );
}
