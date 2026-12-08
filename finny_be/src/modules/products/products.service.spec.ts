import { EProductStatus } from '@finny/shared';
import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { ProductsService } from './products.service';

describe('ProductsService', () => {
  const row = {
    id: 'p-1',
    name: 'Coffee',
    price: new Prisma.Decimal('12.50'),
    status: EProductStatus.Active,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-02T00:00:00.000Z'),
  };
  const findUnique = jest.fn();
  const service = new ProductsService({ product: { findUnique } } as unknown as PrismaService);

  it('returns the price as a number and hides internal columns', async () => {
    findUnique.mockResolvedValue(row);
    await expect(service.findOne('p-1')).resolves.toEqual({
      id: 'p-1',
      name: 'Coffee',
      price: 12.5,
      status: EProductStatus.Active,
      createdAt: row.createdAt,
    });
  });

  it('throws NotFound for an unknown id', async () => {
    findUnique.mockResolvedValue(null);
    await expect(service.findOne('nope')).rejects.toBeInstanceOf(NotFoundException);
  });
});
