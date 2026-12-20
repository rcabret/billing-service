import { Alert, Link, Table, Text, Title, type TableRowType } from '@clickhouse/click-ui';
import type { ReactElement } from 'react';
import {
  api,
  type Initiator,
  type PurchaseEventResponse,
  type PurchaseStatus,
  type RefundResponse,
} from '../api';
import { RefundForm } from '../components/RefundForm';
import { StatusBadge } from '../components/StatusBadge';
import { formatAddress, formatCents, formatDate, shortId } from '../format';
import type { Navigate } from '../navigation';
import { useLoad } from '../useLoad';

// Reps can refund shipped purchases. Pending ones can't be refunded yet, and a failed
// shipment is refunded automatically. The API enforces this too; this only hides the form.
const REFUNDABLE_STATUSES: readonly PurchaseStatus[] = ['SHIPPED', 'PARTIALLY_REFUNDED'];

/** One purchase: what was bought, its status history, its refunds, and the refund form. */
export function PurchaseScreen({
  purchaseId,
  initiatedBy,
  navigate,
}: {
  purchaseId: string;
  initiatedBy: Initiator;
  navigate: Navigate;
}): ReactElement {
  const purchase = useLoad(() => api.getPurchase(purchaseId), purchaseId);
  const events = useLoad(() => api.listPurchaseEvents(purchaseId), purchaseId);
  const refunds = useLoad(() => api.listRefunds(purchaseId), purchaseId);

  function reload(): void {
    purchase.reload();
    events.reload();
    refunds.reload();
  }

  if (purchase.error) return <Alert state="danger" text={purchase.error} />;
  const p = purchase.data;
  if (!p) return <Text color="muted">Loading...</Text>;

  return (
    <div className="stack">
      <div className="row">
        <Title type="h2">{p.productName}</Title>
        <StatusBadge status={p.status} />
      </div>

      <dl className="details">
        <dt>Purchase ID</dt>
        <dd>{p.id}</dd>
        <dt>Customer</dt>
        <dd>
          <Link
            component="button"
            onClick={() => navigate({ name: 'customer', customerId: p.customerId })}
          >
            {p.customerId}
          </Link>
        </dd>
        <dt>Date</dt>
        <dd>{formatDate(p.createdAt)}</dd>
        <dt>Placed by</dt>
        <dd>{p.initiatedBy}</dd>
        <dt>Product</dt>
        <dd>
          {p.productName} ({p.productSku})
        </dd>
        <dt>Quantity</dt>
        <dd>{p.quantity}</dd>
        <dt>Unit price</dt>
        <dd>{formatCents(p.unitPriceCents)}</dd>
        <dt>Total</dt>
        <dd>{formatCents(p.totalCents)}</dd>
        <dt>Refunded</dt>
        <dd>{formatCents(p.refundedCents)}</dd>
        <dt>Shipment</dt>
        <dd>{p.shipmentId ?? 'none'}</dd>
        <dt>Ship to</dt>
        <dd>{formatAddress(p.shippingAddress)}</dd>
      </dl>

      <section className="stack card">
        <Title type="h3">Refund</Title>
        {REFUNDABLE_STATUSES.includes(p.status) ? (
          <RefundForm purchase={p} initiatedBy={initiatedBy} onDone={reload} />
        ) : (
          <Text color="muted">A purchase that is {p.status} can't be refunded.</Text>
        )}
      </section>

      <div className="columns">
        <section className="stack card">
          <Title type="h3">Status history</Title>
          {events.error && <Alert state="danger" text={events.error} />}
          <Table
            headers={[{ label: 'Date' }, { label: 'From' }, { label: 'To' }]}
            // The API lists events oldest first; show the latest on top like every other table.
            // Map before reversing so each row keeps its position-based id.
            rows={(events.data ?? []).map(toEventRow).reverse()}
            loading={events.loading}
          />
        </section>
        <section className="stack card">
          <Title type="h3">Refunds</Title>
          {refunds.error && <Alert state="danger" text={refunds.error} />}
          <Table
            headers={[
              { label: 'Refund' },
              { label: 'Date' },
              { label: 'Amount' },
              { label: 'Reason' },
              { label: 'By' },
            ]}
            // The API lists refunds oldest first; show the newest on top.
            rows={(refunds.data ?? []).map(toRefundRow).reverse()}
            loading={refunds.loading}
            noDataMessage="No refunds"
          />
        </section>
      </div>
    </div>
  );
}

function toEventRow(event: PurchaseEventResponse, index: number): TableRowType {
  return {
    // Events have no id of their own; their position in the history is stable.
    id: index,
    items: [
      { label: formatDate(event.createdAt) },
      { label: event.fromStatus ? <StatusBadge status={event.fromStatus} /> : 'created' },
      { label: <StatusBadge status={event.toStatus} /> },
    ],
  };
}

function toRefundRow(refund: RefundResponse): TableRowType {
  return {
    id: refund.id,
    items: [
      // Same short id as the REFUND row in the customer's ledger.
      { label: <span title={refund.id}>{shortId(refund.id)}</span> },
      { label: formatDate(refund.createdAt) },
      { label: formatCents(refund.amountCents) },
      { label: refund.reason },
      { label: refund.initiatedBy },
    ],
  };
}
