import { ECompanyStatus } from '@finny/shared';
import { PrismaService } from '../../database/prisma.service';
import { WorkingCompanyService } from './working-company.service';

describe('WorkingCompanyService', () => {
  type TCompanyQuery = [{ select: Record<string, boolean> }];
  const findUnique = jest.fn<Promise<unknown>, TCompanyQuery>();
  const findMany = jest.fn<Promise<unknown>, TCompanyQuery>();
  const service = new WorkingCompanyService({
    company: { findUnique, findMany },
  } as unknown as PrismaService);

  it('gives the short name the company switcher shows, null when there is none', async () => {
    findUnique.mockResolvedValue({
      id: 'c-mdr',
      code: 'MDR',
      name: 'Công ty TNHH Mindra',
      shortName: 'Mindra',
      status: ECompanyStatus.Inactive,
    });
    findMany.mockResolvedValue([
      { id: 'c-hl', code: 'HL', name: 'Hoàn Long', shortName: null, status: ECompanyStatus.Active },
    ]);

    await expect(service.findById('c-mdr')).resolves.toEqual({
      id: 'c-mdr',
      code: 'MDR',
      name: 'Công ty TNHH Mindra',
      shortName: 'Mindra',
      isActive: false,
    });
    await expect(service.findSelectable('u-1')).resolves.toEqual([
      { id: 'c-hl', code: 'HL', name: 'Hoàn Long', shortName: null, isActive: true },
    ]);
    expect(findUnique.mock.calls[0]?.[0].select.shortName).toBe(true);
  });
});
