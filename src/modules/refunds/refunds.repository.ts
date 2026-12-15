import type { DbOrTx, Tx } from '../../db/client.js';
import type { PurchaseId, Refund } from '../../domain/entities.js';
import { NotImplementedError } from '../../domain/errors.js';

export type NewRefund = Omit<Refund, 'createdAt'>;

export class RefundsRepository {
  async insert(tx: Tx, refund: NewRefund): Promise<Refund> {
    throw new NotImplementedError('RefundsRepository.insert');
  }

  async findByIdempotencyKey(db: DbOrTx, key: string): Promise<Refund | null> {
    throw new NotImplementedError('RefundsRepository.findByIdempotencyKey');
  }

  async listByPurchase(db: DbOrTx, purchaseId: PurchaseId): Promise<Refund[]> {
    throw new NotImplementedError('RefundsRepository.listByPurchase');
  }
}
