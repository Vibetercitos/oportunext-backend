import type { Clock } from '../../../../shared/application/clock.port.js';
import type { TransactionManager } from '../../../../shared/application/transaction-manager.port.js';
import { AccountActionToken } from '../../domain/account-action-token.js';
import { Email } from '../../domain/email.js';
import { EmailAlreadyRegisteredError } from '../../domain/errors.js';
import { Organization } from '../../domain/organization.js';
import { PersonName } from '../../domain/person-name.js';
import { User } from '../../domain/user.js';
import type { AccountActionTokenRepositoryPort } from '../ports/account-action-token.repository.port.js';
import type { MailSenderPort } from '../ports/mail-sender.port.js';
import type {
  OrganizationListItem,
  OrganizationRepositoryPort,
} from '../ports/organization.repository.port.js';
import type { TokenServicePort } from '../ports/token-service.port.js';
import type { UserRepositoryPort } from '../ports/user.repository.port.js';

export type CreatedOrganization = Omit<OrganizationListItem, 'createdAt'>;

/**
 * Creates the organization and its manager (without password) atomically and
 * then emails the 72-hour first-password link. If the email fails, the
 * organization stays created and the manager can use password recovery.
 */
export class CreateOrganization {
  constructor(
    private readonly organizations: OrganizationRepositoryPort,
    private readonly users: UserRepositoryPort,
    private readonly actionTokens: AccountActionTokenRepositoryPort,
    private readonly tokens: TokenServicePort,
    private readonly mailer: MailSenderPort,
    private readonly transactions: TransactionManager,
    private readonly clock: Clock,
  ) {}

  async execute(input: {
    name: string;
    managerEmail: string;
    managerFirstName: string;
    managerLastName: string;
  }): Promise<CreatedOrganization> {
    const now = this.clock.now();
    const name = PersonName.create(input.managerFirstName, input.managerLastName, {
      firstName: 'managerFirstName',
      lastName: 'managerLastName',
    });
    const email = Email.create(input.managerEmail, 'managerEmail');
    const organization = Organization.create({
      id: crypto.randomUUID(),
      name: input.name,
      now,
    });
    const manager = User.createManager({
      id: crypto.randomUUID(),
      email,
      name,
      organizationId: organization.id,
      now,
    });
    const link = this.tokens.generateOpaqueToken();

    await this.transactions.run(async () => {
      if (await this.users.existsByEmail(email)) {
        throw new EmailAlreadyRegisteredError();
      }
      await this.organizations.insert(organization);
      await this.users.insert(manager);
      await this.actionTokens.insert(
        AccountActionToken.issue({
          id: crypto.randomUUID(),
          userId: manager.id,
          type: 'set_password',
          tokenHash: link.hash,
          now,
        }),
      );
    });

    try {
      await this.mailer.sendSetPasswordLink(email.value, link.value);
    } catch {
      // Logged by the mail adapter; recovery also serves accounts without password.
    }

    return {
      id: organization.id,
      name: organization.name,
      isActive: organization.isActive,
      managers: [
        {
          id: manager.id,
          email: email.value,
          displayName: `${name.firstName} ${name.lastName}`,
        },
      ],
    };
  }
}
