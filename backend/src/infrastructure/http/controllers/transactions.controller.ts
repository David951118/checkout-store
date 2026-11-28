import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CreateTransactionUseCase } from '../../../application/use-cases/create-transaction.use-case';
import { GetTransactionUseCase } from '../../../application/use-cases/get-transaction.use-case';
import { ProcessPaymentUseCase } from '../../../application/use-cases/process-payment.use-case';
import { CreateTransactionDto, PayTransactionDto } from '../dto/requests.dto';
import { TransactionDto, toTransactionDto } from '../dto/responses.dto';
import { unwrap } from '../unwrap';

/** Writes that create orders or move money get a stricter rate limit. */
const STRICT_LIMIT = { default: { limit: 10, ttl: 60_000 } };

@ApiTags('transactions')
@Controller('transactions')
export class TransactionsController {
  constructor(
    private readonly createTransaction: CreateTransactionUseCase,
    private readonly processPayment: ProcessPaymentUseCase,
    private readonly getTransaction: GetTransactionUseCase,
  ) {}

  @Post()
  @Throttle(STRICT_LIMIT)
  @ApiOperation({
    summary: 'Create a PENDING transaction with its customer and delivery',
  })
  @ApiNotFoundResponse({ description: 'Product not found' })
  @ApiConflictResponse({ description: 'Not enough stock' })
  async create(@Body() body: CreateTransactionDto): Promise<TransactionDto> {
    const result = await this.createTransaction.execute({
      productId: body.productId,
      quantity: body.quantity,
      customer: body.customer,
      delivery: {
        ...body.delivery,
        postalCode: body.delivery.postalCode ?? null,
      },
    });
    return toTransactionDto(unwrap(result));
  }

  @Post(':id/payment')
  @HttpCode(HttpStatus.OK)
  @Throttle(STRICT_LIMIT)
  @ApiOperation({
    summary: 'Charge the tokenized card and settle the order',
    description:
      'Returns the transaction with its final status (APPROVED, DECLINED, ' +
      'ERROR...). It can still be PENDING if the gateway takes too long; ' +
      'in that case poll GET /transactions/{id}.',
  })
  @ApiNotFoundResponse({ description: 'Transaction not found' })
  @ApiConflictResponse({
    description: 'Transaction already paid/in payment, or stock ran out',
  })
  async pay(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: PayTransactionDto,
  ): Promise<TransactionDto> {
    const result = await this.processPayment.execute({
      transactionId: id,
      cardToken: body.cardToken,
      card: { brand: body.cardBrand, lastFour: body.cardLastFour },
      installments: body.installments,
      acceptanceToken: body.acceptanceToken,
      personalDataAuthToken: body.personalDataAuthToken,
    });
    return toTransactionDto(unwrap(result));
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get a transaction, refreshing a pending payment status',
  })
  @ApiNotFoundResponse({ description: 'Transaction not found' })
  async get(@Param('id', ParseUUIDPipe) id: string): Promise<TransactionDto> {
    return toTransactionDto(unwrap(await this.getTransaction.execute(id)));
  }
}
