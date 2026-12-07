import { Application } from '../../../domain/application.js';
import { ApplicationOrmEntity } from './application.orm.entity.js';

export function applicationToDomain(orm: ApplicationOrmEntity): Application {
  return Application.rehydrate({
    id: orm.id,
    opportunityId: orm.opportunityId,
    volunteerId: orm.volunteerId,
    status: orm.status,
    source: orm.source,
    recommendationId: orm.recommendationId,
    createdAt: orm.createdAt,
    updatedAt: orm.updatedAt,
  });
}

export function applicationToOrm(domain: Application): ApplicationOrmEntity {
  const orm = new ApplicationOrmEntity();
  orm.id = domain.id;
  orm.opportunityId = domain.opportunityId;
  orm.volunteerId = domain.volunteerId;
  orm.status = domain.status;
  orm.source = domain.source;
  orm.recommendationId = domain.recommendationId;
  orm.createdAt = domain.createdAt;
  orm.updatedAt = domain.updatedAt;
  return orm;
}
