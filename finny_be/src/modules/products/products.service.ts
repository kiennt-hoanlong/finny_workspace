import { IProduct } from '@finny/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, Product } from '@prisma/client';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { PrismaService } from '../../database/prisma.service';
import { CreateProductDto } from './dto/create-product.dto';
import { ProductQueryDto } from './dto/product-query.dto';

/** `IProduct` before it is written as JSON, where `createdAt` becomes a string. */
export interface IProductView extends Omit<IProduct, 'createdAt'> {
  createdAt: Date;
}

/** Explicit field list; `Decimal` becomes a JSON number (at most 12 digits, so no precision loss). */
const toView = ({ id, name, price, status, createdAt }: Product): IProductView => ({
  id,
  name,
  price: price.toNumber(),
  status,
  createdAt,
});

/** `contains` becomes LIKE, and Prisma leaves its wildcards in place: match them literally. */
const escapeLikePattern = (value: string): string => value.replace(/[\\%_]/g, '\\$&');

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async create({ name, price, status }: CreateProductDto): Promise<IProductView> {
    return toView(await this.prisma.product.create({ data: { name, price, status } }));
  }

  async findAll(query: ProductQueryDto): Promise<PaginatedResult<IProductView>> {
    const where: Prisma.ProductWhereInput = query.q
      ? { name: { contains: escapeLikePattern(query.q), mode: 'insensitive' } }
      : {};
    const [products, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      }),
      this.prisma.product.count({ where }),
    ]);
    return new PaginatedResult(products.map(toView), total, query);
  }

  async findOne(id: string): Promise<IProductView> {
    const product = await this.prisma.product.findUnique({ where: { id } });
    if (!product) {
      throw new NotFoundException('Product not found');
    }
    return toView(product);
  }
}
