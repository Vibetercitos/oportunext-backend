import { AsyncLocalStorage } from 'node:async_hooks';
import { Inject, Injectable } from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import { TransactionManager } from '../application/transaction-manager.port.js';

const transactionStorage = new AsyncLocalStorage<EntityManager>();

/**
 * Keeps the transaction's EntityManager in AsyncLocalStorage, so repositories
 * join the current transaction without the use cases passing it around.
 */
@Injectable()
export class TypeOrmTransactionManager extends TransactionManager {
  constructor(@Inject(DataSource) private readonly dataSource: DataSource) {
    super();
  }

  run<T>(work: () => Promise<T>): Promise<T> {
    if (transactionStorage.getStore()) return work();
    return this.dataSource.transaction((manager) =>
      transactionStorage.run(manager, work),
    );
  }
}

/** EntityManager of the current transaction, or the default one outside it. */
export function currentEntityManager(dataSource: DataSource): EntityManager {
  return transactionStorage.getStore() ?? dataSource.manager;
}
