import { EUserRole } from '@finny/shared';
import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { CreateProductDto } from './dto/create-product.dto';
import { ProductQueryDto } from './dto/product-query.dto';
import { ProductResponseDto } from './dto/product-response.dto';
import { IProductView, ProductsService } from './products.service';

@ApiTags('products')
@ApiErrors(HttpStatus.BAD_REQUEST, HttpStatus.TOO_MANY_REQUESTS)
@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @ApiBearerAuth()
  @Roles(EUserRole.Admin)
  @ApiEnvelope(ProductResponseDto, { status: HttpStatus.CREATED })
  @ApiErrors(HttpStatus.UNAUTHORIZED, HttpStatus.FORBIDDEN)
  @Post()
  create(@Body() dto: CreateProductDto): Promise<IProductView> {
    return this.productsService.create(dto);
  }

  /** Public: the catalogue is browsable without an account. */
  @Public()
  @ApiEnvelope(ProductResponseDto, { paginated: true })
  @Get()
  findAll(@Query() query: ProductQueryDto): Promise<PaginatedResult<IProductView>> {
    return this.productsService.findAll(query);
  }

  /** Public: same as the list. */
  @Public()
  @ApiEnvelope(ProductResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND)
  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<IProductView> {
    return this.productsService.findOne(id);
  }
}
