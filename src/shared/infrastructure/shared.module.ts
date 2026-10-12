import { Global, Module } from '@nestjs/common';
import { Clock } from '../application/clock.port.js';
import { TransactionManager } from '../application/transaction-manager.port.js';
import { SystemClock } from './system-clock.js';
import { TypeOrmTransactionManager } from './typeorm-transaction-manager.js';

/** Adapters of the shared ports, available to every module. */
@Global()
@Module({
  providers: [
    { provide: Clock, useClass: SystemClock },
    { provide: TransactionManager, useClass: TypeOrmTransactionManager },
  ],
  exports: [Clock, TransactionManager],
})
export class SharedModule {}
