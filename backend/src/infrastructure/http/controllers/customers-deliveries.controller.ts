import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
} from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import {
  GetCustomerUseCase,
  GetDeliveryUseCase,
  UpdateDeliveryAddressUseCase,
} from '../../../application/use-cases/customers-deliveries.use-cases';
import { UpdateDeliveryDto } from '../dto/requests.dto';
import { CustomerResponseDto, DeliveryDto } from '../dto/responses.dto';
import { unwrap } from '../unwrap';

@ApiTags('customers')
@Controller('customers')
export class CustomersController {
  constructor(private readonly getCustomer: GetCustomerUseCase) {}

  @Get(':id')
  @ApiOperation({ summary: 'Get a customer' })
  @ApiNotFoundResponse({ description: 'Customer not found' })
  async get(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<CustomerResponseDto> {
    return unwrap(await this.getCustomer.execute(id));
  }
}

@ApiTags('deliveries')
@Controller('deliveries')
export class DeliveriesController {
  constructor(
    private readonly getDelivery: GetDeliveryUseCase,
    private readonly updateAddress: UpdateDeliveryAddressUseCase,
  ) {}

  @Get(':id')
  @ApiOperation({ summary: 'Get a delivery and its status' })
  @ApiNotFoundResponse({ description: 'Delivery not found' })
  async get(@Param('id', ParseUUIDPipe) id: string): Promise<DeliveryDto> {
    return unwrap(await this.getDelivery.execute(id));
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Change the address of a delivery not yet closed' })
  @ApiNotFoundResponse({ description: 'Delivery not found' })
  @ApiConflictResponse({ description: 'The delivery can no longer change' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateDeliveryDto,
  ): Promise<DeliveryDto> {
    return unwrap(await this.updateAddress.execute(id, body));
  }
}

@ApiTags('health')
@Controller('health')
export class HealthController {
  @Get()
  @ApiOperation({ summary: 'Liveness probe' })
  check(): { status: string } {
    return { status: 'ok' };
  }
}
