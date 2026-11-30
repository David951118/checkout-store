import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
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
import { ListProductsQueryDto, QuoteRequestDto } from '../dto/requests.dto';
import { ProductCatalogDto, ProductDto, QuoteDto } from '../dto/responses.dto';
import { unwrap } from '../unwrap';

@ApiTags('products')
@Controller('products')
export class ProductsController {
  constructor(
    private readonly listProducts: ListProductsUseCase,
    private readonly getProduct: GetProductUseCase,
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
}

@ApiTags('quotes')
@Controller('quotes')
export class QuotesController {
  constructor(private readonly getQuote: GetQuoteUseCase) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Price a cart: products amount, base fee and delivery fee',
    description:
      'Nothing is stored. Prices always come from the catalog; the same ' +
      'calculation is repeated when the transaction is created.',
  })
  @ApiNotFoundResponse({ description: 'A product was not found' })
  @ApiConflictResponse({ description: 'Not enough stock of a product' })
  async quote(@Body() body: QuoteRequestDto): Promise<QuoteDto> {
    return unwrap(await this.getQuote.execute(body.items));
  }
}
