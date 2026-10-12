import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { IdentityModule } from '../identity/identity.module.js';
import { ApplicationModule } from '../application/application.module.js';
import { NotificacionEnviadaOrmEntity } from './infrastructure/out/persistence/notification-sent.orm.entity.js';
import { TypeOrmNotificationRepository } from './infrastructure/out/persistence/typeorm-notification.repository.js';
import { NotificationRepositoryPort } from './application/ports/notification.repository.port.js';
import { UserEmailLookupPort } from './application/ports/user-email-lookup.port.js';
import { UserEmailLookupAdapter } from './infrastructure/out/adapters/user-email-lookup.adapter.js';
import { MailSenderPort } from '../identity/application/ports/mail-sender.port.js';
import { ProcessStatusChangeNotificationUseCase } from './application/use-cases/process-status-change-notification.use-case.js';
import { ApplicationStatusChangedListener } from './infrastructure/in/events/application-status-changed.listener.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([NotificacionEnviadaOrmEntity]),
    IdentityModule,
    ApplicationModule,
  ],
  providers: [
    {
      provide: NotificationRepositoryPort,
      useClass: TypeOrmNotificationRepository,
    },
    {
      provide: UserEmailLookupPort,
      useClass: UserEmailLookupAdapter,
    },
    {
      provide: ProcessStatusChangeNotificationUseCase,
      useFactory: (
        repo: NotificationRepositoryPort,
        lookup: UserEmailLookupPort,
        mailer: MailSenderPort,
      ) => new ProcessStatusChangeNotificationUseCase(repo, lookup, mailer),
      inject: [NotificationRepositoryPort, UserEmailLookupPort, MailSenderPort],
    },
    ApplicationStatusChangedListener,
  ],
})
export class NotificationModule {}
