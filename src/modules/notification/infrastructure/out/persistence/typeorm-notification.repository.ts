import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { NotificacionEnviada } from '../../../domain/notification.js';
import type { NotificationRepositoryPort } from '../../../application/ports/notification.repository.port.js';
import { NotificacionEnviadaOrmEntity } from './notification-sent.orm.entity.js';

@Injectable()
export class TypeOrmNotificationRepository
  implements NotificationRepositoryPort
{
  constructor(
    @InjectRepository(NotificacionEnviadaOrmEntity)
    private readonly repo: Repository<NotificacionEnviadaOrmEntity>,
  ) {}

  async tryInsert(notificacion: NotificacionEnviada): Promise<boolean> {
    const orm = new NotificacionEnviadaOrmEntity();
    orm.id = notificacion.id;
    orm.idempotencyKey = notificacion.idempotencyKey;
    orm.applicationId = notificacion.applicationId;
    orm.statusNotified = notificacion.statusNotified;
    orm.sentAt = notificacion.sentAt;

    try {
      await this.repo.insert(orm);
      return true;
    } catch (err) {
      // Postgres error 23505: unique_violation
      if (
        typeof err === 'object' &&
        err !== null &&
        'code' in err &&
        err.code === '23505'
      ) {
        return false;
      }
      throw err;
    }
  }
}
