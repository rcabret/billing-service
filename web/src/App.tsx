import { Button, Link, Text, TextField, Title } from '@clickhouse/click-ui';
import { useState, type ReactElement } from 'react';
import { demoCustomers } from './demo';
import { useView } from './navigation';
import { CustomerScreen } from './screens/CustomerScreen';
import { PurchaseScreen } from './screens/PurchaseScreen';
import { PurchasesScreen } from './screens/PurchasesScreen';

export function App(): ReactElement {
  const [view, navigate] = useView();
  const [repName, setRepName] = useState('cs-rep');

  return (
    <div className="page">
      <header className="top-bar">
        <Title type="h1" size="lg">
          <Link component="button" onClick={() => navigate({ name: 'purchases' })}>
            Customer service
          </Link>
        </Title>
        <div className="row">
          <Text color="muted">Rep</Text>
          <TextField value={repName} onChange={setRepName} />
        </div>
      </header>

      {view.name === 'purchases' && (
        <>
          <section className="row">
            <Text color="muted">Demo customers:</Text>
            {demoCustomers.map((customer) => (
              <Button
                key={customer.id}
                type="secondary"
                label={customer.name}
                onClick={() => navigate({ name: 'customer', customerId: customer.id })}
              />
            ))}
          </section>
          <PurchasesScreen navigate={navigate} />
        </>
      )}
      {view.name === 'customer' && (
        // key: a different customer starts with fresh form state.
        <CustomerScreen
          key={view.customerId}
          customerId={view.customerId}
          initiatedBy={repName.trim() || 'cs-rep'}
          navigate={navigate}
        />
      )}
      {view.name === 'purchase' && (
        <PurchaseScreen
          key={view.purchaseId}
          purchaseId={view.purchaseId}
          initiatedBy={repName.trim() || 'cs-rep'}
          navigate={navigate}
        />
      )}
    </div>
  );
}
