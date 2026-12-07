import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { CreateProductDto } from './dto/create-product.dto';
import { ProductQueryDto } from './dto/product-query.dto';
import { IProductView, ProductsService } from './products.service';

@ApiTags('products')
@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @ApiBearerAuth()
  @Roles(Role.ADMIN)
  @Post()
  create(@Body() dto: CreateProductDto): Promise<IProductView> {
    return this.productsService.create(dto);
  }

  /** Public: the catalogue is browsable without an account. */
  @Public()
  @Get()
  findAll(@Query() query: ProductQueryDto): Promise<PaginatedResult<IProductView>> {
    return this.productsService.findAll(query);
  }

  /** Public: same as the list. */
  @Public()
  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<IProductView> {
    return this.productsService.findOne(id);
  }
}
