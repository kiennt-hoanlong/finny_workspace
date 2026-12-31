import { PiiCipherService } from '../../common/crypto/pii-cipher.service';
import { PrismaService } from '../../database/prisma.service';
import { FileStorageService } from '../../storage/file-storage.service';
import { PermissionsService } from '../access-control/permissions.service';
import { AuditExportLimits } from './audit-export-limits';
import { AuditExportRunnerService } from './audit-export-runner.service';

const CLAIMED = { id: 'e-1', requestedById: 'u-1', companyId: 'c-1', filter: {}, upToSeq: 9 };

const composeRunner = (overrides: {
  findFirst: jest.Mock;
  openWrite?: jest.Mock;
  updateMany?: jest.Mock;
}) => {
  const updateMany = overrides.updateMany ?? jest.fn().mockResolvedValue({ count: 1 });
  const prisma = {
    auditExport: {
      findFirst: overrides.findFirst,
      updateMany,
      count: jest.fn().mockResolvedValue(0),
    },
  } as unknown as PrismaService;
  const storage = {
    openWrite: overrides.openWrite ?? jest.fn(),
    remove: jest.fn().mockResolvedValue(undefined),
  } as unknown as FileStorageService;
  const runner = new AuditExportRunnerService(
    prisma,
    {} as PermissionsService,
    {} as PiiCipherService,
    storage,
    new AuditExportLimits(),
  );
  return { runner, updateMany, storage };
};

describe('AuditExportRunnerService', () => {
  it('survives a database that fails while it looks for the next export, and looks again later', async () => {
    const findFirst = jest
      .fn()
      .mockRejectedValueOnce(new Error('pool exhausted'))
      .mockResolvedValue(null);
    const { runner } = composeRunner({ findFirst });

    runner.wake();
    await expect(runner.idle()).resolves.toBeUndefined();
    runner.wake();
    await runner.idle();

    expect(findFirst.mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  it('marks the export failed when the store cannot even open the file', async () => {
    const findFirst = jest.fn().mockResolvedValueOnce(CLAIMED).mockResolvedValue(null);
    const openWrite = jest.fn(() => {
      throw new Error('store down');
    });
    const { runner, updateMany } = composeRunner({ findFirst, openWrite });

    runner.wake();
    await runner.idle();

    const written = updateMany.mock.calls.map(
      ([update]: [{ data: { status?: string } }]) => update.data.status,
    );
    expect(written).toContain('FAILED');
  });

  it('does not keep asking a database that cannot be written to', async () => {
    const findFirst = jest.fn().mockResolvedValue(CLAIMED);
    const updateMany = jest.fn().mockRejectedValue(new Error('read-only'));
    const { runner } = composeRunner({ findFirst, updateMany });

    runner.wake();
    await runner.idle();

    expect(findFirst).toHaveBeenCalledTimes(1);
  });
});
