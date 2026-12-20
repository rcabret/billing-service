-- Record who made each purchase on the purchase itself (it was only on its ledger debit).
ALTER TABLE purchases ADD COLUMN initiated_by TEXT;

-- Existing purchases: copy it from the purchase's PURCHASE_DEBIT ledger entry.
UPDATE purchases p
SET initiated_by = l.initiated_by
FROM credit_ledger_entries l
WHERE l.purchase_id = p.id AND l.type = 'PURCHASE_DEBIT';

-- Every purchase has a debit, so none should be left; this keeps NOT NULL safe regardless.
UPDATE purchases SET initiated_by = 'anonymous' WHERE initiated_by IS NULL;

ALTER TABLE purchases ALTER COLUMN initiated_by SET NOT NULL;
