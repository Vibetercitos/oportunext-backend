import { Column, Entity, PrimaryColumn } from 'typeorm';
import type { OnboardingProgress, OnboardingScope } from '../../domain/onboarding.js';

@Entity('onboarding_progress')
export class OnboardingOrmEntity {
  @PrimaryColumn('uuid') id: string;
  @Column('uuid', { name: 'user_id' }) userId: string;
  @Column('varchar', { length: 10 }) role: OnboardingScope['role'];
  @Column('uuid', { name: 'organization_id', nullable: true }) orgId: string | null;
  @Column('varchar', { length: 20 }) status: OnboardingProgress['status'];
  @Column('varchar', { name: 'primary_step', length: 10 }) primary: OnboardingProgress['primary'];
  @Column('varchar', { name: 'secondary_step', length: 10 }) secondary: OnboardingProgress['secondary'];
  @Column('timestamptz', { name: 'welcome_claimed_at', nullable: true }) welcomeClaimedAt: Date | null;
  @Column('timestamptz', { name: 'completed_at', nullable: true }) completedAt: Date | null;
  @Column('timestamptz', { name: 'acknowledged_at', nullable: true }) acknowledgedAt: Date | null;
  @Column('smallint', { name: 'tour_step', default: 0 }) tourStep: number;
  @Column('boolean', { name: 'tour_paused', default: true }) tourPaused: boolean;
  @Column('timestamptz', { name: 'tour_finished_at', nullable: true }) tourFinishedAt: Date | null;
}
