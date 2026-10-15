import { describe, expect, it } from 'vitest';
import { Application } from './application.js';
import {
  ApplicationAlreadyResolvedError,
  InvalidApplicationStatusTransitionError,
} from './errors.js';

describe('Application (Domain)', () => {
  it('se crea en estado submitted', () => {
    const app = Application.create({
      opportunityId: 'opp1',
      volunteerId: 'vol1',
    });

    expect(app.id).toBeDefined();
    expect(app.opportunityId).toBe('opp1');
    expect(app.volunteerId).toBe('vol1');
    expect(app.status).toBe('submitted');
  });

  it('permite retirar postulación en estado submitted', () => {
    const app = Application.create({
      opportunityId: 'opp1',
      volunteerId: 'vol1',
    });

    app.withdraw();
    expect(app.status).toBe('withdrawn');
  });

  it('permite cambiar de submitted a in_review y luego a accepted', () => {
    const app = Application.create({
      opportunityId: 'opp1',
      volunteerId: 'vol1',
    });

    app.changeStatus('in_review');
    expect(app.status).toBe('in_review');

    app.changeStatus('accepted');
    expect(app.status).toBe('accepted');
  });

  it('impide decidir antes de iniciar la revisión', () => {
    const app = Application.create({ opportunityId: 'opp1', volunteerId: 'vol1' });
    expect(() => app.changeStatus('accepted')).toThrow(InvalidApplicationStatusTransitionError);
  });

  it('lanza error al intentar retirar postulación ya aceptada o rechazada', () => {
    const app = Application.create({
      opportunityId: 'opp1',
      volunteerId: 'vol1',
    });

    app.changeStatus('in_review');
    app.changeStatus('accepted');
    expect(() => app.withdraw()).toThrow(ApplicationAlreadyResolvedError);
  });

  it('lanza error al intentar transición de estado inválida', () => {
    const app = Application.create({
      opportunityId: 'opp1',
      volunteerId: 'vol1',
    });

    app.changeStatus('in_review');
    app.changeStatus('rejected');
    expect(() => app.changeStatus('in_review')).toThrow(
      InvalidApplicationStatusTransitionError,
    );
  });
});
