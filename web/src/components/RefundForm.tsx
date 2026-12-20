import { Alert, Button, Text, TextField } from '@clickhouse/click-ui';
import { useState, type ReactElement } from 'react';
import { api, type Initiator, type PurchaseResponse } from '../api';
import { dollarsToCents, formatCents } from '../format';
import { useAction } from '../useAction';

/** Refund part or all of a purchase. An empty amount refunds everything still refundable. */
export function RefundForm({
  purchase,
  initiatedBy,
  onDone,
}: {
  purchase: PurchaseResponse;
  initiatedBy: Initiator;
  onDone: () => void;
}): ReactElement {
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const action = useAction();

  const refundable = purchase.totalCents - purchase.refundedCents;
  const full = amount.trim() === '';
  const amountCents = full ? refundable : dollarsToCents(amount);
  const missing =
    amountCents === null
      ? 'Enter an amount greater than $0, or leave it empty for a full refund.'
      : amountCents > refundable
        ? `At most ${formatCents(refundable)} can still be refunded.`
        : reason.trim() === ''
          ? 'Enter a reason: it is saved with the refund.'
          : null;

  async function submit(): Promise<void> {
    if (missing !== null || amountCents === null) return;
    // Omitting amountCents asks the API for a full refund of what's left.
    const body = full ? { reason: reason.trim() } : { amountCents, reason: reason.trim() };
    if (await action.run(() => api.createRefund(purchase.id, body, initiatedBy))) {
      setAmount('');
      setReason('');
      onDone();
    }
  }

  return (
    <div className="stack">
      <div className="row">
        <TextField
          label="Amount ($)"
          placeholder={`${(refundable / 100).toFixed(2)} (full)`}
          value={amount}
          onChange={setAmount}
          error={!full && (amountCents === null || amountCents > refundable)}
        />
        <TextField
          label="Reason (required)"
          placeholder="Item arrived damaged"
          value={reason}
          onChange={setReason}
        />
      </div>
      <div className="row">
        <Button
          label={amountCents === null ? 'Refund' : `Refund ${formatCents(amountCents)}`}
          type="danger"
          disabled={missing !== null || action.running}
          onClick={() => void submit()}
        />
      </div>
      {missing && <Text color="muted">{missing}</Text>}
      {action.error && <Alert state="danger" text={action.error} />}
    </div>
  );
}
