import { Alert, BigStat, Badge, Table, Title, type TableRowType } from '@clickhouse/click-ui';
import type { ReactElement } from 'react';
import { api, type Initiator, type LedgerEntryResponse } from '../api';
import { BuyForm } from '../components/BuyForm';
import { CreditForm } from '../components/CreditForm';
import { LedgerTypeBadge } from '../components/LedgerTypeBadge';
import { PurchaseLink } from '../components/PurchaseLink';
import { PurchasesTable } from '../components/PurchasesTable';
import { formatAddress, formatCents, formatDate, shortId } from '../format';
import type { Navigate } from '../navigation';
import { useLoad } from '../useLoad';

const LEDGER_HEADERS = [
  { label: 'Date' },
  { label: 'Type' },
  { label: 'Amount' },
  { label: 'Balance' },
  { label: 'Reason' },
  { label: 'Purchase' },
  { label: 'Refund' },
  { label: 'By' },
];

/** One customer: who they are, their credits, buying for them, and their purchases. */
export function CustomerScreen({
  customerId,
  initiatedBy,
  navigate,
}: {
  customerId: string;
  initiatedBy: Initiator;
  navigate: Navigate;
}): ReactElement {
  const customer = useLoad(() => api.getCustomer(customerId), customerId);
  const balance = useLoad(() => api.getBalance(customerId), customerId);
  const check = useLoad(() => api.verifyBalance(customerId), customerId);
  const ledger = useLoad(() => api.listLedger(customerId), customerId);
  const purchases = useLoad(() => api.listCustomerPurchases(customerId), customerId);

  // After a write, everything below the header can have changed.
  function reload(): void {
    balance.reload();
    check.reload();
    ledger.reload();
    purchases.reload();
  }

  // Unknown customer: nothing else on this screen can work.
  if (customer.error) return <Alert state="danger" text={customer.error} />;

  return (
    <div className="stack">
      <section className="stack">
        <Title type="h2">{customer.data?.name ?? 'Loading...'}</Title>
        <dl className="details">
          <dt>Customer ID</dt>
          <dd>{customerId}</dd>
          {customer.data && (
            <>
              <dt>Email</dt>
              <dd>{customer.data.email}</dd>
              <dt>Address</dt>
              <dd>{formatAddress(customer.data.shippingAddress)}</dd>
            </>
          )}
        </dl>
      </section>

      <section className="row">
        <BigStat
          label="Credit balance"
          title={balance.data ? formatCents(balance.data.balanceCents) : '...'}
        />
        {check.data && (
          <Badge
            text={check.data.matches ? 'Balance matches ledger' : 'Balance does NOT match ledger'}
            state={check.data.matches ? 'success' : 'danger'}
          />
        )}
      </section>
      {(balance.error ?? check.error) && (
        <Alert state="danger" text={balance.error ?? check.error ?? ''} />
      )}

      <div className="columns">
        <section className="stack card">
          <Title type="h3">Adjust credits</Title>
          <CreditForm
            customerId={customerId}
            balanceCents={balance.data?.balanceCents ?? null}
            initiatedBy={initiatedBy}
            onDone={reload}
          />
        </section>
        <section className="stack card">
          <Title type="h3">Buy for this customer</Title>
          <BuyForm
            customerId={customerId}
            balanceCents={balance.data?.balanceCents ?? null}
            initiatedBy={initiatedBy}
            onDone={reload}
          />
        </section>
      </div>

      <section className="stack card">
        <Title type="h3">Purchases</Title>
        {purchases.error && <Alert state="danger" text={purchases.error} />}
        <PurchasesTable
          purchases={purchases.data ?? []}
          loading={purchases.loading}
          navigate={navigate}
          showCustomer={false}
        />
      </section>

      <section className="stack card">
        <Title type="h3">Credit ledger</Title>
        {ledger.error && <Alert state="danger" text={ledger.error} />}
        <Table
          headers={LEDGER_HEADERS}
          rows={(ledger.data ?? []).map((entry) => toLedgerRow(entry, navigate))}
          loading={ledger.loading}
          noDataMessage="No ledger entries yet"
        />
      </section>
    </div>
  );
}

function toLedgerRow(entry: LedgerEntryResponse, navigate: Navigate): TableRowType {
  return {
    id: entry.id,
    items: [
      { label: formatDate(entry.createdAt) },
      { label: <LedgerTypeBadge type={entry.type} /> },
      // amountCents is signed: credits in are positive, debits negative.
      { label: `${entry.amountCents > 0 ? '+' : ''}${formatCents(entry.amountCents)}` },
      { label: formatCents(entry.balanceAfterCents) },
      { label: entry.reason },
      // Which purchase (and refund) caused this entry. Grants and deductions have neither.
      {
        label: entry.purchaseId ? (
          <PurchaseLink purchaseId={entry.purchaseId} navigate={navigate} />
        ) : (
          ''
        ),
      },
      {
        label: entry.refundId ? <span title={entry.refundId}>{shortId(entry.refundId)}</span> : '',
      },
      { label: entry.initiatedBy },
    ],
  };
}
