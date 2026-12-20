import { Button, Text, Title } from '@clickhouse/click-ui';
import type { ReactElement } from 'react';

export function App(): ReactElement {
  return (
    <main className="page">
      <Title type="h1">Customer service</Title>
      <Text color="muted">Billing service console</Text>
      <Button label="It works" />
    </main>
  );
}
