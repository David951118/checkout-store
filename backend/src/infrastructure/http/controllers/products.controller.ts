import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import {
  GetProductUseCase,
  GetQuoteUseCase,
  ListProductsUseCase,
} from '../../../application/use-cases/products.use-cases';
import { ListProductsQueryDto, QuoteQueryDto } from '../dto/requests.dto';
import { ProductCatalogDto, ProductDto, QuoteDto } from '../dto/responses.dto';
import { unwrap } from '../unwrap';

@ApiTags('products')
@Controller('products')
export class ProductsController {
  constructor(
    private readonly listProducts: ListProductsUseCase,
    private readonly getProduct: GetProductUseCase,
    private readonly getQuote: GetQuoteUseCase,
  ) {}

  @Get()
  @ApiOperation({ summary: 'List products with stock, filters and pagination' })
  async list(@Query() query: ListProductsQueryDto): Promise<ProductCatalogDto> {
    return unwrap(await this.listProducts.execute(query));
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get one product with its current stock' })
  @ApiNotFoundResponse({ description: 'Product not found' })
  async get(@Param('id', ParseUUIDPipe) id: string): Promise<ProductDto> {
    return unwrap(await this.getProduct.execute(id));
  }

  @Get(':id/quote')
  @ApiOperation({
    summary: 'Price of an order: products amount, base fee and delivery fee',
  })
  @ApiNotFoundResponse({ description: 'Product not found' })
  @ApiConflictResponse({ description: 'Not enough stock' })
  async quote(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() { quantity }: QuoteQueryDto,
  ): Promise<QuoteDto> {
    return unwrap(await this.getQuote.execute(id, quantity));
  }
}
