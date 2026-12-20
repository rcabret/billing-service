import { Alert, Link, Table, Title, type TableRowType } from '@clickhouse/click-ui';
import type { ReactElement } from 'react';
import { api, type PurchaseResponse } from '../api';
import { PurchaseLink } from '../components/PurchaseLink';
import { StatusBadge } from '../components/StatusBadge';
import { formatCents, formatDate, shortId } from '../format';
import type { Navigate } from '../navigation';
import { useLoad } from '../useLoad';

// ClickUI's table uses a fixed layout: columns without a width share the space equally. Short
// columns get a narrow fixed width and Status gets room for its longest pill (PARTIALLY_REFUNDED);
// Date, Customer and Product share what's left.
const HEADERS = [
  { label: 'Purchase', width: '110px' },
  { label: 'Date' },
  { label: 'Customer' },
  { label: 'Product' },
  { label: 'Quantity', width: '90px' },
  { label: 'Total', width: '100px' },
  { label: 'Refunded', width: '100px' },
  { label: 'Status', width: '200px' },
  { label: 'By', width: '110px' },
];

/** All purchases across customers, newest first. */
export function PurchasesScreen({ navigate }: { navigate: Navigate }): ReactElement {
  const purchases = useLoad(api.listPurchases, 'all');

  return (
    <section className="stack card">
      <Title type="h2">Recent purchases</Title>
      {purchases.error && <Alert state="danger" text={purchases.error} />}
      <PurchasesTable
        purchases={purchases.data ?? []}
        loading={purchases.loading}
        navigate={navigate}
      />
    </section>
  );
}

/** Also used on the customer screen. Click a row to open the purchase. */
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
  const headers = showCustomer ? HEADERS : HEADERS.filter((h) => h.label !== 'Customer');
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

  return <Table headers={headers} rows={rows} loading={loading} noDataMessage="No purchases yet" />;
}
