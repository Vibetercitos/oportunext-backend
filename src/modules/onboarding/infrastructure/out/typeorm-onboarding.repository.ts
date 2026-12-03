import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { DataSource, IsNull } from 'typeorm';
import { TransactionManager } from '../../../../shared/application/transaction-manager.port.js';
import { currentEntityManager } from '../../../../shared/infrastructure/typeorm-transaction-manager.js';
import { OnboardingRepository } from '../../application/ports/onboarding.repository.port.js';
import { initialProgress, type OnboardingProgress, type OnboardingScope } from '../../domain/onboarding.js';
import { OnboardingOrmEntity } from './onboarding.orm.entity.js';
import { toProgress } from './onboarding.mapper.js';

const whereScope = ({ userId, role, orgId }: OnboardingScope) => ({ userId, role, orgId: orgId ?? IsNull() });

@Injectable()
export class TypeOrmOnboardingRepository extends OnboardingRepository {
  constructor(private readonly source: DataSource, private readonly transactions: TransactionManager) { super(); }

  async find(scope: OnboardingScope): Promise<OnboardingProgress | null> {
    const row = await currentEntityManager(this.source).getRepository(OnboardingOrmEntity).findOneBy(whereScope(scope));
    return row ? toProgress(row) : null;
  }

  update<T>(scope: OnboardingScope, apply: (current: OnboardingProgress) => Promise<{ progress: OnboardingProgress; result: T }>): Promise<T> {
    return this.transactions.run(async () => {
      const repository = currentEntityManager(this.source).getRepository(OnboardingOrmEntity);
      await repository.createQueryBuilder().insert().values({ id: randomUUID(), ...scope, ...initialProgress() }).orIgnore().execute();
      const row = await repository.findOneOrFail({ where: whereScope(scope), lock: { mode: 'pessimistic_write' } });
      const { progress, result } = await apply(toProgress(row));
      await repository.update(row.id, progress);
      return result;
    });
  }
}
