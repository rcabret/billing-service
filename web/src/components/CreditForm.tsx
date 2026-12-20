import { Alert, Button, Text, TextField } from '@clickhouse/click-ui';
import { useState, type ReactElement } from 'react';
import { api, type Initiator } from '../api';
import { dollarsToCents } from '../format';
import { useAction } from '../useAction';

/** Grant or deduct credits. `onDone` refreshes the screen. */
export function CreditForm({
  customerId,
  initiatedBy,
  onDone,
}: {
  customerId: string;
  initiatedBy: Initiator;
  onDone: () => void;
}): ReactElement {
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const action = useAction();
  const amountCents = dollarsToCents(amount);
  // Say why the buttons are disabled instead of leaving the rep guessing.
  const missing =
    amountCents === null
      ? 'Enter an amount greater than $0, like 25 or 25.50.'
      : reason.trim() === ''
        ? 'Enter a reason: it is saved in the ledger.'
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
          disabled={missing !== null || action.running}
          onClick={() => void submit('grants')}
        />
        <Button
          label="Deduct"
          type="secondary"
          disabled={missing !== null || action.running}
          onClick={() => void submit('deductions')}
        />
      </div>
      {missing && <Text color="muted">{missing}</Text>}
      {action.error && <Alert state="danger" text={action.error} />}
    </div>
  );
}
