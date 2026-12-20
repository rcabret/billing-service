import { Alert, Button, TextField } from '@clickhouse/click-ui';
import { useState, type ReactElement } from 'react';
import { api, type Initiator } from '../api';
import { dollarsToCents, formatCents } from '../format';
import { useAction } from '../useAction';

/** Grant or deduct credits. `balanceCents` (null while loading) catches over-deductions early. */
export function CreditForm({
  customerId,
  balanceCents,
  initiatedBy,
  onDone,
}: {
  customerId: string;
  balanceCents: number | null;
  initiatedBy: Initiator;
  onDone: () => void;
}): ReactElement {
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const action = useAction();
  const amountCents = dollarsToCents(amount);
  const ready = amountCents !== null && reason.trim() !== '';
  // A deduction can't take the balance below zero; the API enforces this too.
  const overBalance = amountCents !== null && balanceCents !== null && amountCents > balanceCents;
  // Warn only about a typed amount that is wrong; an empty field just keeps the buttons disabled.
  const warning =
    amount.trim() !== '' && amountCents === null
      ? 'Enter an amount greater than $0, like 25 or 25.50.'
      : overBalance && balanceCents !== null
        ? `The balance is ${formatCents(balanceCents)}, so this amount can be granted but not deducted.`
        : null;

  async function submit(kind: 'grants' | 'deductions'): Promise<void> {
    if (amountCents === null) return;
    const body = { amountCents, reason: reason.trim() };
    if (await action.run(() => api.adjustCredits(customerId, kind, body, initiatedBy))) {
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
          placeholder="25.00"
          value={amount}
          onChange={setAmount}
          error={amount !== '' && amountCents === null}
        />
        <TextField
          label="Reason (required)"
          placeholder="Goodwill credit"
          value={reason}
          onChange={setReason}
        />
      </div>
      <div className="row">
        <Button
          label="Grant"
          disabled={!ready || action.running}
          onClick={() => void submit('grants')}
        />
        <Button
          label="Deduct"
          type="secondary"
          disabled={!ready || overBalance || action.running}
          onClick={() => void submit('deductions')}
        />
      </div>
      {warning && <Alert state="warning" text={warning} />}
      {action.error && <Alert state="danger" text={action.error} />}
    </div>
  );
}
