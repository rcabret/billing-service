import { Button, Link, Text, TextField, Title } from '@clickhouse/click-ui';
import { useState, type FormEvent, type ReactElement } from 'react';
import type { View } from './navigation';
import { PurchasesScreen } from './screens/PurchasesScreen';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function App(): ReactElement {
  const [view, setView] = useState<View>({ name: 'purchases' });
  const [repName, setRepName] = useState('cs-rep');
  const [customerSearch, setCustomerSearch] = useState('');

  function openCustomer(event: FormEvent): void {
    event.preventDefault();
    const customerId = customerSearch.trim();
    if (UUID.test(customerId)) setView({ name: 'customer', customerId });
  }

  return (
    <div className="page">
      <header className="top-bar">
        <Title type="h1" size="lg">
          <Link component="button" onClick={() => setView({ name: 'purchases' })}>
            Customer service
          </Link>
        </Title>
        <form className="row" onSubmit={openCustomer}>
          <TextField
            placeholder="Customer id"
            value={customerSearch}
            onChange={setCustomerSearch}
            error={customerSearch.trim() !== '' && !UUID.test(customerSearch.trim())}
          />
          <Button htmlType="submit" type="secondary" label="Open customer" />
        </form>
        <div className="row">
          <Text color="muted">Acting as</Text>
          <TextField value={repName} onChange={setRepName} />
        </div>
      </header>

      {view.name === 'purchases' && <PurchasesScreen navigate={setView} />}
      {view.name !== 'purchases' && (
        <Text color="muted">The {view.name} screen comes in the next step.</Text>
      )}
    </div>
  );
}
