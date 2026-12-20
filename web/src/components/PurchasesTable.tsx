import { Link, Table, type TableHeaderType, type TableRowType } from '@clickhouse/click-ui';
import type { ReactElement } from 'react';
import type { PurchaseResponse } from '../api';
import { formatCents, formatDate, shortId } from '../format';
import type { Navigate } from '../navigation';
import { PurchaseLink } from './PurchaseLink';
import { StatusBadge } from './StatusBadge';

// ClickUI's table uses a fixed layout: columns without a width share the space equally. Short
// columns get a narrow fixed width and Status gets room for its longest pill (PARTIALLY_REFUNDED);
// Date, Customer and Product share what's left.
function headers(showCustomer: boolean): TableHeaderType[] {
  return [
    { label: 'Purchase', width: '110px' },
    { label: 'Date' },
    ...(showCustomer ? [{ label: 'Customer' }] : []),
    { label: 'Product' },
    { label: 'Quantity', width: '90px' },
    { label: 'Total', width: '100px' },
    { label: 'Refunded', width: '100px' },
    { label: 'Status', width: '200px' },
    { label: 'By', width: '110px' },
  ];
}

/** Purchases, one per row; click a row to open it. The customer screen hides the Customer column. */
export function PurchasesTable({
  purchases,
  loading,
  navigate,
  showCustomer = true,
}: {
  purchases: PurchaseResponse[];
  loading: boolean;
  navigate: Navigate;
  showCustomer?: boolean;
}): ReactElement {
  const rows: TableRowType[] = purchases.map((purchase) => ({
    id: purchase.id,
    className: 'clickable',
    onClick: () => navigate({ name: 'purchase', purchaseId: purchase.id }),
    items: [
      { label: <PurchaseLink purchaseId={purchase.id} navigate={navigate} /> },
      { label: formatDate(purchase.createdAt) },
      ...(showCustomer
        ? [
            {
              label: (
                <Link
                  component="button"
                  title={purchase.customerId}
                  onClick={(event) => {
                    // Open the customer instead of the purchase the row links to.
                    event.stopPropagation();
                    navigate({ name: 'customer', customerId: purchase.customerId });
                  }}
                >
                  {shortId(purchase.customerId)}
                </Link>
              ),
            },
          ]
        : []),
      { label: purchase.productName },
      { label: purchase.quantity },
      { label: formatCents(purchase.totalCents) },
      { label: purchase.refundedCents > 0 ? formatCents(purchase.refundedCents) : '' },
      { label: <StatusBadge status={purchase.status} /> },
      { label: purchase.initiatedBy },
    ],
  }));

  return (
    <Table
      headers={headers(showCustomer)}
      rows={rows}
      loading={loading}
      noDataMessage="No purchases yet"
    />
  );
}
