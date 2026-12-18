-- Rename "actor" (who made the change) to the plainer "initiated_by".
ALTER TABLE credit_ledger_entries RENAME COLUMN actor TO initiated_by;
ALTER TABLE refunds RENAME COLUMN actor TO initiated_by;
