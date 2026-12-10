import { describe, expect, it, vi } from 'vitest';
import type { ClassifyOpportunityFields } from '../../../application/use-cases/classify-opportunity-fields.use-case.js';
import { FieldClassificationScheduler } from './field-classification.scheduler.js';

describe('Planificador de la clasificación por área', () => {
  it('una falla queda en el log y no rompe la siguiente vuelta', async () => {
    const execute = vi
      .fn()
      .mockRejectedValueOnce(new Error('db down'))
      .mockResolvedValueOnce({ classified: 1, unchanged: 0, unclassified: 0 });
    const scheduler = new FieldClassificationScheduler(
      { execute } as unknown as ClassifyOpportunityFields,
      60,
    );
    const error = vi
      .spyOn(scheduler['logger'], 'error')
      .mockImplementation(() => undefined);
    await scheduler.tick();
    expect(error).toHaveBeenCalledWith(expect.stringContaining('db down'));
    await scheduler.tick();
    expect(execute).toHaveBeenCalledTimes(2);
  });

  it('no superpone corridas', async () => {
    let finish!: () => void;
    const execute = vi.fn(
      () =>
        new Promise(
          (resolve) =>
            (finish = () =>
              resolve({ classified: 0, unchanged: 0, unclassified: 0 })),
        ),
    );
    const scheduler = new FieldClassificationScheduler(
      { execute } as unknown as ClassifyOpportunityFields,
      60,
    );
    const first = scheduler.tick();
    const second = scheduler.tick();
    expect(second).toBe(first);
    finish();
    await first;
    expect(execute).toHaveBeenCalledTimes(1);
  });
});
