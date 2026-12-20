import { Alert, Button, NumberField, Text, TextField } from '@clickhouse/click-ui';
import { useState, type ReactElement } from 'react';
import { api, type Initiator, type PurchaseResponse } from '../api';
import { demoProducts } from '../demo';
import { formatCents, isUuid } from '../format';
import { useAction } from '../useAction';
import { useLoad } from '../useLoad';
import { StatusBadge } from './StatusBadge';

/** Buy a product on the customer's behalf: pick it, preview the price, choose a quantity. */
export function BuyForm({
  customerId,
  initiatedBy,
  onDone,
}: {
  customerId: string;
  initiatedBy: Initiator;
  onDone: () => void;
}): ReactElement {
  const [productId, setProductId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [bought, setBought] = useState<PurchaseResponse | null>(null);
  const action = useAction();

  const validId = isUuid(productId);
  const product = useLoad(
    () => (validId ? api.getProduct(productId.trim()) : Promise.resolve(null)),
    productId.trim(),
  );
  const qty = Number(quantity);
  const validQty = Number.isInteger(qty) && qty >= 1 && qty <= 1000;
  const price = product.data?.priceCents;

  async function buy(): Promise<void> {
    if (!product.data || !validQty) return;
    const body = { customerId, productId: product.data.id, quantity: qty };
    await action.run(async () => {
      setBought(await api.createPurchase(body, initiatedBy));
      onDone();
    });
  }

  return (
    <div className="stack">
      <div className="row">
        {demoProducts.map((demo) => (
          <Button
            key={demo.id}
            type="secondary"
            label={demo.name}
            onClick={() => setProductId(demo.id)}
          />
        ))}
      </div>
      <div className="row">
        <TextField
          label="Product id"
          value={productId}
          onChange={setProductId}
          error={productId !== '' && !validId}
        />
        <NumberField
          label="Quantity"
          value={quantity}
          onChange={setQuantity}
          min={1}
          max={1000}
          error={!validQty}
        />
      </div>
      {validId && product.loading && <Text color="muted">Looking up product...</Text>}
      {validId && product.error && <Alert state="danger" text={product.error} />}
      {product.data && price !== undefined && (
        <Text>
          {product.data.name} ({product.data.sku}) at {formatCents(price)}
          {validQty && ` × ${qty} = ${formatCents(price * qty)}`}
        </Text>
      )}
      <div className="row">
        <Button
          label="Buy"
          disabled={!product.data || !validQty || action.running}
          onClick={() => void buy()}
        />
        {bought && (
          <Text>
            Bought {bought.productName} × {bought.quantity}: <StatusBadge status={bought.status} />
          </Text>
        )}
      </div>
      {action.error && <Alert state="danger" text={action.error} />}
    </div>
  );
}
