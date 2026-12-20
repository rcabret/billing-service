import { Alert, Title } from '@clickhouse/click-ui';
import type { ReactElement } from 'react';
import { api } from '../api';
import { PurchasesTable } from '../components/PurchasesTable';
import type { Navigate } from '../navigation';
import { useLoad } from '../useLoad';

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
