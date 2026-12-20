import { Alert, Button, NumberField, Text, TextField } from '@clickhouse/click-ui';
import { useEffect, useState, type ReactElement } from 'react';
import { api, type Initiator, type PurchaseResponse } from '../api';
import { demoProducts } from '../demo';
import { formatCents, isUuid } from '../format';
import { useAction } from '../useAction';
import { useLoad } from '../useLoad';
import { StatusBadge } from './StatusBadge';

/** Buy a product on the customer's behalf: pick it, preview the price, choose a quantity. */
export function BuyForm({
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
  const [productId, setProductId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [bought, setBought] = useState<PurchaseResponse | null>(null);

  // The "Bought ..." confirmation is temporary: it hides after a few seconds.
  useEffect(() => {
    if (!bought) return;
    const timer = setTimeout(() => setBought(null), 5000);
    return (): void => clearTimeout(timer);
  }, [bought]);

  // Starting the next purchase also hides it.
  function chooseProduct(id: string): void {
    setBought(null);
    setProductId(id);
  }
  const action = useAction();

  const validId = isUuid(productId);
  const product = useLoad(
    () => (validId ? api.getProduct(productId.trim()) : Promise.resolve(null)),
    productId.trim(),
  );
  const qty = Number(quantity);
  const validQty = Number.isInteger(qty) && qty >= 1 && qty <= 1000;
  const price = product.data?.priceCents;
  const totalCents = price !== undefined && validQty ? price * qty : null;
  // The API rejects a purchase the balance can't cover; say so before the rep clicks Buy.
  const tooExpensive = totalCents !== null && balanceCents !== null && totalCents > balanceCents;
  const warning = !validQty
    ? 'Quantity must be a whole number from 1 to 1000.'
    : tooExpensive && balanceCents !== null && totalCents !== null
      ? `Not enough credit: the total is ${formatCents(totalCents)} but the balance is ${formatCents(balanceCents)}.`
      : null;

  async function buy(): Promise<void> {
    if (!product.data || !validQty) return;
    const body = { customerId, productId: product.data.id, quantity: qty };
    await action.run(async () => {
      setBought(await api.createPurchase(body, initiatedBy));
      // Start the next purchase from an empty form. Keeping the old product would show a
      // "not enough credit" warning as soon as the lower balance reloads.
      setProductId('');
      setQuantity('1');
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
            onClick={() => chooseProduct(demo.id)}
          />
        ))}
      </div>
      <div className="row">
        <TextField
          label="Product id"
          value={productId}
          onChange={chooseProduct}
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
        <dl className="receipt">
          <dt>
            {product.data.name} ({product.data.sku})
          </dt>
          <dd>{formatCents(price)}</dd>
          <dt>Quantity</dt>
          <dd>{validQty ? qty : '?'}</dd>
          <dt className="receipt-total">Total</dt>
          <dd className="receipt-total">{totalCents !== null ? formatCents(totalCents) : '-'}</dd>
        </dl>
      )}
      <div className="row">
        <Button
          label="Buy"
          disabled={!product.data || warning !== null || action.running}
          onClick={() => void buy()}
        />
        {bought && (
          <Text>
            Bought {bought.productName}, quantity {bought.quantity}:{' '}
            <StatusBadge status={bought.status} />
          </Text>
        )}
      </div>
      {warning && <Alert state="warning" text={warning} />}
      {action.error && <Alert state="danger" text={action.error} />}
    </div>
  );
}
