import {
  type FactoryProvider,
  type InjectionToken,
  Module,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Clock } from '../../shared/application/clock.port.js';
import { TransactionManager } from '../../shared/application/transaction-manager.port.js';
import type { Env } from '../../shared/config/env.js';
import { ValidationError } from '../../shared/domain/application-error.js';
import { createHttpMailClient } from '../../shared/infrastructure/http-mail-client.factory.js';
import { cloudinaryCredentialsFrom } from '../../shared/infrastructure/cloudinary.js';
import { SecurityModule } from '../../shared/security/security.module.js';
import { AuditModule } from '../audit/audit.module.js';
import { AuditLogPort } from '../audit/application/ports/audit-log.port.js';
import { OpportunityModule } from '../opportunity/opportunity.module.js';
import { OrganizationProfilePresenter } from './application/organization-profile-presenter.js';
import { PasswordLinkRedeemer } from './application/password-link-redeemer.js';
import { AccountActionTokenRepositoryPort } from './application/ports/account-action-token.repository.port.js';
import { MailSenderPort } from './application/ports/mail-sender.port.js';
import { OrganizationFileStoragePort } from './application/ports/organization-file-storage.port.js';
import { OrganizationOpportunitiesPort } from './application/ports/organization-opportunities.port.js';
import { OrganizationRepositoryPort } from './application/ports/organization.repository.port.js';
import { AdminOverviewPort } from './application/ports/admin-overview.port.js';
import { PasswordHasherPort } from './application/ports/password-hasher.port.js';
import { RefreshTokenRepositoryPort } from './application/ports/refresh-token.repository.port.js';
import { TokenServicePort } from './application/ports/token-service.port.js';
import { UserRepositoryPort } from './application/ports/user.repository.port.js';
import { SessionIssuer } from './application/session-issuer.js';
import { ChangeOrganizationStatus } from './application/use-cases/change-organization-status.use-case.js';
import { ChangeUserStatus } from './application/use-cases/change-user-status.use-case.js';
import { CreateOrganization } from './application/use-cases/create-organization.use-case.js';
import { GetCurrentSession } from './application/use-cases/get-current-session.use-case.js';
import { RenameOwnAccount } from './application/use-cases/rename-own-account.use-case.js';
import { AccountNames } from './application/account-names.js';
import { AccountNamesPort } from './application/ports/account-names.port.js';
import { OnboardingAccountPort } from './application/ports/onboarding-account.port.js';
import { OnboardingAccount } from './application/onboarding-account.js';
import { GetAdminOrganizationOverview, GetAdminUserOverview } from './application/use-cases/get-admin-overview.use-cases.js';
import { GetOrganizationProfile } from './application/use-cases/get-organization-profile.use-case.js';
import { ListOrganizations } from './application/use-cases/list-organizations.use-case.js';
import { ListUsers } from './application/use-cases/list-users.use-case.js';
import { Login } from './application/use-cases/login.use-case.js';
import { Logout } from './application/use-cases/logout.use-case.js';
import {
  ConfirmOrganizationGalleryImage,
  ConfirmOrganizationLogo,
  RequestOrganizationFileUpload,
} from './application/use-cases/organization-files.use-cases.js';
import { RefreshSession } from './application/use-cases/refresh-session.use-case.js';
import { RegisterVolunteer } from './application/use-cases/register-volunteer.use-case.js';
import { RequestPasswordReset } from './application/use-cases/request-password-reset.use-case.js';
import { ResetPassword } from './application/use-cases/reset-password.use-case.js';
import { SeedFirstAdmin } from './application/use-cases/seed-first-admin.use-case.js';
import { SetInitialPassword } from './application/use-cases/set-initial-password.use-case.js';
import { UpdateOrganizationProfile } from './application/use-cases/update-organization-profile.use-case.js';
import { VerifyLink } from './application/use-cases/verify-link.use-case.js';
import { AdminOrganizationsController } from './infrastructure/in/http/admin-organizations.controller.js';
import { AdminUsersController } from './infrastructure/in/http/admin-users.controller.js';
import { AuthController } from './infrastructure/in/http/auth.controller.js';
import { OrganizationProfileController } from './infrastructure/in/http/organization-profile.controller.js';
import { HttpMailSender } from './infrastructure/out/mail/http-mail-sender.js';
import { SmtpMailSender } from './infrastructure/out/mail/smtp-mail-sender.js';
import { AccountActionTokenOrmEntity } from './infrastructure/out/persistence/account-action-token.orm.entity.js';
import { OrganizationOrmEntity } from './infrastructure/out/persistence/organization.orm.entity.js';
import { RefreshTokenOrmEntity } from './infrastructure/out/persistence/refresh-token.orm.entity.js';
import { TypeOrmAccountActionTokenRepository } from './infrastructure/out/persistence/typeorm-account-action-token.repository.js';
import { TypeOrmOrganizationRepository } from './infrastructure/out/persistence/typeorm-organization.repository.js';
import { TypeOrmAdminOverview } from './infrastructure/out/persistence/typeorm-admin-overview.js';
import { TypeOrmRefreshTokenRepository } from './infrastructure/out/persistence/typeorm-refresh-token.repository.js';
import { TypeOrmUserRepository } from './infrastructure/out/persistence/typeorm-user.repository.js';
import { UserOrmEntity } from './infrastructure/out/persistence/user.orm.entity.js';
import { BcryptPasswordHasher } from './infrastructure/out/security/bcrypt-password-hasher.js';
import { JwtTokenService } from './infrastructure/out/security/jwt-token.service.js';
import { CloudinaryOrganizationFileStorage } from './infrastructure/out/storage/cloudinary-organization-file-storage.js';
import { InMemoryOrganizationFileStorage } from './infrastructure/out/storage/in-memory-organization-file-storage.js';
import { S3OrganizationFileStorage } from './infrastructure/out/storage/s3-organization-file-storage.js';

/** Use cases are plain classes: the module builds them with their ports. */
function useCase<T>(
  type: new (...args: any[]) => T,
  inject: InjectionToken[],
): FactoryProvider<T> {
  return {
    provide: type,
    useFactory: (...deps: unknown[]) => new type(...deps),
    inject,
  };
}

const users = UserRepositoryPort;
const organizations = OrganizationRepositoryPort;
const refreshTokens = RefreshTokenRepositoryPort;
const actionTokens = AccountActionTokenRepositoryPort;
const hasher = PasswordHasherPort;
const tokens = TokenServicePort;
const mailer = MailSenderPort;
const transactions = TransactionManager;
const clock = Clock;
const orgStorage = OrganizationFileStoragePort;
const orgOpportunities = OrganizationOpportunitiesPort;
const adminOverview = AdminOverviewPort;

/**
 * Implements the `identidad` and `organizaciones` capabilities: one module
 * because deactivating an organization revokes its managers' sessions in the
 * same transaction (design.md).
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      OrganizationOrmEntity,
      UserOrmEntity,
      RefreshTokenOrmEntity,
      AccountActionTokenOrmEntity,
    ]),
    SecurityModule,
    AuditModule,
    // Provides OrganizationOpportunitiesPort (opportunities of the profile).
    OpportunityModule,
  ],
  controllers: [
    AuthController,
    AdminUsersController,
    AdminOrganizationsController,
    OrganizationProfileController,
  ],
  providers: [
    // Port -> adapter.
    { provide: users, useClass: TypeOrmUserRepository },
    { provide: organizations, useClass: TypeOrmOrganizationRepository },
    { provide: adminOverview, useClass: TypeOrmAdminOverview },
    { provide: refreshTokens, useClass: TypeOrmRefreshTokenRepository },
    { provide: actionTokens, useClass: TypeOrmAccountActionTokenRepository },
    {
      provide: hasher,
      useFactory: (config: ConfigService<Env, true>) =>
        new BcryptPasswordHasher(config.get('BCRYPT_COST', { infer: true })),
      inject: [ConfigService],
    },
    { provide: tokens, useClass: JwtTokenService },
    {
      // smtp (Mailpit in development), or brevo/resend (HTTP API; Railway blocks SMTP).
      provide: mailer,
      useFactory: (config: ConfigService<Env, true>) => {
        const client = createHttpMailClient({
          MAIL_TRANSPORT: config.get('MAIL_TRANSPORT', { infer: true }),
          MAIL_FROM: config.get('MAIL_FROM', { infer: true }),
          MAIL_REPLY_TO: config.get('MAIL_REPLY_TO', { infer: true }),
          BREVO_API_KEY: config.get('BREVO_API_KEY', { infer: true }),
          RESEND_API_KEY: config.get('RESEND_API_KEY', { infer: true }),
        });
        return client
          ? new HttpMailSender(client, config.get('FRONTEND_URL', { infer: true }))
          : new SmtpMailSender(config);
      },
      inject: [ConfigService],
    },
    {
      // Same driver as profiles; on S3, same bucket with a different key prefix.
      provide: orgStorage,
      useFactory: (config: ConfigService<Env, true>) => {
        const driver = config.get('PROFILE_STORAGE_DRIVER', { infer: true });
        if (driver === 'memory') {
          return new InMemoryOrganizationFileStorage();
        }
        if (driver === 'cloudinary') {
          return new CloudinaryOrganizationFileStorage(
            cloudinaryCredentialsFrom(config),
          );
        }
        const region = config.get('AWS_REGION', { infer: true });
        const bucket = config.get('AWS_S3_PROFILE_BUCKET', { infer: true });
        if (!region || !bucket) {
          throw new ValidationError([
            {
              field: 'AWS_S3_PROFILE_BUCKET',
              message: 'S3 profile bucket and region are required',
            },
          ]);
        }
        return new S3OrganizationFileStorage(bucket, region);
      },
      inject: [ConfigService],
    },

    // Application services and use cases.
    useCase(SessionIssuer, [refreshTokens, tokens, clock]),
    useCase(OnboardingAccount, [users, organizations]),
    { provide: OnboardingAccountPort, useExisting: OnboardingAccount },
    useCase(PasswordLinkRedeemer, [
      users,
      actionTokens,
      hasher,
      tokens,
      transactions,
      clock,
    ]),
    {
      provide: RegisterVolunteer,
      useFactory: (
        userRepository: UserRepositoryPort,
        passwordHasher: PasswordHasherPort,
        systemClock: Clock,
        config: ConfigService<Env, true>,
      ) =>
        new RegisterVolunteer(
          userRepository,
          passwordHasher,
          systemClock,
          config.get('CONSENT_VERSION', { infer: true }),
        ),
      inject: [users, hasher, clock, ConfigService],
    },
    useCase(Login, [users, organizations, hasher, SessionIssuer]),
    useCase(RefreshSession, [
      users,
      organizations,
      refreshTokens,
      tokens,
      SessionIssuer,
      transactions,
      clock,
    ]),
    useCase(Logout, [refreshTokens, tokens, clock]),
    useCase(GetCurrentSession, [users, organizations]),
    useCase(AccountNames, [users]),
    { provide: AccountNamesPort, useExisting: AccountNames },
    useCase(RenameOwnAccount, [AccountNames, GetCurrentSession]),
    useCase(VerifyLink, [actionTokens, tokens, clock]),
    useCase(SetInitialPassword, [PasswordLinkRedeemer]),
    useCase(RequestPasswordReset, [
      users,
      actionTokens,
      tokens,
      mailer,
      transactions,
      clock,
    ]),
    useCase(ResetPassword, [PasswordLinkRedeemer, refreshTokens]),
    useCase(ListUsers, [users]),
    useCase(GetAdminUserOverview, [adminOverview]),
    useCase(GetAdminOrganizationOverview, [adminOverview]),
    useCase(ChangeUserStatus, [users, refreshTokens, transactions, clock, AuditLogPort]),
    useCase(SeedFirstAdmin, [users, hasher, clock]),
    useCase(CreateOrganization, [
      organizations,
      users,
      actionTokens,
      tokens,
      mailer,
      transactions,
      clock,
    ]),
    useCase(ListOrganizations, [organizations]),
    useCase(ChangeOrganizationStatus, [
      organizations,
      users,
      refreshTokens,
      transactions,
      clock,
      AuditLogPort,
    ]),
    useCase(OrganizationProfilePresenter, [orgStorage, orgOpportunities]),
    useCase(GetOrganizationProfile, [organizations, OrganizationProfilePresenter]),
    useCase(UpdateOrganizationProfile, [
      organizations,
      OrganizationProfilePresenter,
    ]),
    useCase(RequestOrganizationFileUpload, [orgStorage]),
    useCase(ConfirmOrganizationLogo, [
      organizations,
      orgStorage,
      OrganizationProfilePresenter,
    ]),
    useCase(ConfirmOrganizationGalleryImage, [
      organizations,
      orgStorage,
      OrganizationProfilePresenter,
    ]),
  ],
  // Other modules use only the public ports.
  exports: [AccountNamesPort, OnboardingAccountPort],
})
export class IdentityModule {}
