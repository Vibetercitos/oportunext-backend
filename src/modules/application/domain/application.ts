import {
  ApplicationAlreadyResolvedError,
  InvalidApplicationStatusTransitionError,
} from './errors.js';

export const APPLICATION_STATUSES = [
  'submitted',
  'in_review',
  'accepted',
  'rejected',
  'withdrawn',
] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];
export const APPLICATION_SOURCES = ['search', 'map', 'recommendation', 'organization_profile', 'direct'] as const;
export type ApplicationSource = (typeof APPLICATION_SOURCES)[number];

export interface CreateApplicationParams {
  id?: string;
  opportunityId: string;
  volunteerId: string;
  source?: ApplicationSource;
  recommendationId?: string | null;
  now?: Date;
}

export interface ApplicationProps {
  id: string;
  opportunityId: string;
  volunteerId: string;
  status: ApplicationStatus;
  source?: ApplicationSource;
  recommendationId?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export class Application {
  private constructor(private readonly props: ApplicationProps) {}

  static create(params: CreateApplicationParams): Application {
    const now = params.now ?? new Date();
    return new Application({
      id: params.id ?? crypto.randomUUID(),
      opportunityId: params.opportunityId,
      volunteerId: params.volunteerId,
      status: 'submitted',
      source: params.source ?? 'direct',
      recommendationId: params.recommendationId ?? null,
      createdAt: now,
      updatedAt: now,
    });
  }

  static rehydrate(props: ApplicationProps): Application {
    return new Application({ ...props });
  }

  get id(): string {
    return this.props.id;
  }

  get opportunityId(): string {
    return this.props.opportunityId;
  }

  get volunteerId(): string {
    return this.props.volunteerId;
  }

  get status(): ApplicationStatus {
    return this.props.status;
  }

  get source(): ApplicationSource { return this.props.source ?? 'direct'; }
  get recommendationId(): string | null { return this.props.recommendationId ?? null; }

  get createdAt(): Date {
    return this.props.createdAt;
  }

  get updatedAt(): Date {
    return this.props.updatedAt;
  }

  withdraw(now = new Date()): void {
    if (this.props.status === 'accepted' || this.props.status === 'rejected') {
      throw new ApplicationAlreadyResolvedError();
    }
    if (this.props.status === 'withdrawn') {
      throw new InvalidApplicationStatusTransitionError('withdrawn', 'withdrawn');
    }
    this.props.status = 'withdrawn';
    this.props.updatedAt = now;
  }

  changeStatus(newStatus: ApplicationStatus, now = new Date()): void {
    if (this.props.status === 'withdrawn') {
      throw new InvalidApplicationStatusTransitionError('withdrawn', newStatus);
    }
    if (newStatus === 'withdrawn') {
      this.withdraw(now);
      return;
    }
    const validNextStates: Record<ApplicationStatus, ApplicationStatus[]> = {
      submitted: ['in_review'],
      in_review: ['accepted', 'rejected'],
      accepted: [],
      rejected: [],
      withdrawn: [],
    };

    const allowed = validNextStates[this.props.status];
    if (!allowed.includes(newStatus)) {
      throw new InvalidApplicationStatusTransitionError(this.props.status, newStatus);
    }

    this.props.status = newStatus;
    this.props.updatedAt = now;
  }
}
