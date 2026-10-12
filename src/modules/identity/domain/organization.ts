import { ValidationError } from '../../../shared/domain/application-error.js';

export const ORGANIZATION_NAME_MAX_LENGTH = 150;

export interface OrganizationProps {
  id: string;
  name: string;
  isActive: boolean;
  createdAt: Date;
}

/** Pilot organization registered by the admin together with its manager. */
export class Organization {
  private constructor(private readonly props: OrganizationProps) {}

  static create(params: { id: string; name: string; now: Date }): Organization {
    const name = params.name.trim();
    if (!name || name.length > ORGANIZATION_NAME_MAX_LENGTH) {
      throw new ValidationError([
        {
          field: 'name',
          message: `Name must have between 1 and ${ORGANIZATION_NAME_MAX_LENGTH} characters`,
        },
      ]);
    }
    return new Organization({
      id: params.id,
      name,
      isActive: true,
      createdAt: params.now,
    });
  }

  static restore(props: OrganizationProps): Organization {
    return new Organization({ ...props });
  }

  get id(): string {
    return this.props.id;
  }

  get name(): string {
    return this.props.name;
  }

  get isActive(): boolean {
    return this.props.isActive;
  }

  activate(): void {
    this.props.isActive = true;
  }

  deactivate(): void {
    this.props.isActive = false;
  }

  toProps(): OrganizationProps {
    return { ...this.props };
  }
}
