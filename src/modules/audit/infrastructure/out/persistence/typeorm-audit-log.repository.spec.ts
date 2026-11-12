import { Logger } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { vi } from 'vitest';
import { TypeOrmAuditLogRepository } from './typeorm-audit-log.repository.js';

describe('TypeOrmAuditLogRepository', () => {
  it('persists only allowed metadata and omits metadata from the console event', async () => {
    const insert = vi.fn().mockResolvedValue(undefined);
    const dataSource = { manager: { getRepository: () => ({ insert }) } } as unknown as DataSource;
    const log = vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);

    try {
      const audit = new TypeOrmAuditLogRepository(dataSource);
      const event = await audit.record({
        actorId: crypto.randomUUID(), actorRole: 'admin', action: 'user.deactivated',
        resourceType: 'user', resourceId: crypto.randomUUID(), outcome: 'allowed',
        metadata: { reason: 'policy', password: 'secret-password', token: 'secret-token' },
      });

      expect(event.metadata).toEqual({ reason: 'policy' });
      expect(insert).toHaveBeenCalledWith(expect.objectContaining({ metadata: { reason: 'policy' } }));
      const line = String(log.mock.calls[0]?.[0]);
      expect(line).toContain('user.deactivated');
      expect(line).not.toContain('metadata');
      expect(line).not.toContain('secret-password');
      expect(line).not.toContain('secret-token');
    } finally {
      log.mockRestore();
    }
  });

  it('propagates a persistence failure without logging a successful event', async () => {
    const insert = vi.fn().mockRejectedValue(new Error('database unavailable'));
    const dataSource = { manager: { getRepository: () => ({ insert }) } } as unknown as DataSource;
    const log = vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    try {
      const audit = new TypeOrmAuditLogRepository(dataSource);
      await expect(audit.record({ actorId: null, actorRole: null, action: 'cv.access_denied', resourceType: 'cv', resourceId: null, outcome: 'denied' })).rejects.toThrow('database unavailable');
      expect(log).not.toHaveBeenCalled();
    } finally {
      log.mockRestore();
    }
  });

  it('reads related user events with pagination, newest first', async () => {
    const userId = crypto.randomUUID();
    const row = {
      id: crypto.randomUUID(), actorId: userId, actorRole: 'admin',
      action: 'user.deactivated', resourceType: 'user', resourceId: userId,
      outcome: 'allowed', metadata: {}, occurredAt: new Date(),
    };
    const query = {
      where: vi.fn().mockReturnThis(), orderBy: vi.fn().mockReturnThis(),
      skip: vi.fn().mockReturnThis(), take: vi.fn().mockReturnThis(),
      getManyAndCount: vi.fn().mockResolvedValue([[row], 3]),
    };
    const dataSource = {
      manager: { getRepository: () => ({ createQueryBuilder: () => query }) },
    } as unknown as DataSource;
    const result = await new TypeOrmAuditLogRepository(dataSource).listForUser(userId, 2, 1);
    expect(result).toMatchObject({ items: [row], total: 3, page: 2, pageSize: 1 });
    expect(query.where).toHaveBeenCalledWith(expect.stringContaining('audit.actorId = :userId'), expect.objectContaining({ userId }));
    expect(query.orderBy).toHaveBeenCalledWith('audit.occurredAt', 'DESC');
    expect(query.skip).toHaveBeenCalledWith(1);
    expect(query.take).toHaveBeenCalledWith(1);
  });
});
