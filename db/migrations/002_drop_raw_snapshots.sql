-- The snapshotted columns (price, SKU, name, shipping address) are all the purchase needs.
-- The full raw upstream payloads were redundant, so drop them.
ALTER TABLE purchases
  DROP COLUMN product_snapshot,
  DROP COLUMN customer_snapshot;
