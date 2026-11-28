import { Inject, Injectable } from '@nestjs/common';
import { Customer } from '../../domain/customer';
import {
  Delivery,
  DeliveryAddress,
  canChangeAddress,
} from '../../domain/delivery';
import { AppError, appError } from '../../domain/errors';
import { Railway, Result, err, ok } from '../../shared/result';
import type {
  CustomerRepository,
  DeliveryRepository,
} from '../ports/repositories';
import { CUSTOMER_REPOSITORY, DELIVERY_REPOSITORY } from '../ports/tokens';

@Injectable()
export class GetCustomerUseCase {
  constructor(
    @Inject(CUSTOMER_REPOSITORY)
    private readonly customers: CustomerRepository,
  ) {}

  async execute(id: string): Promise<Result<Customer, AppError>> {
    const customer = await this.customers.findById(id);
    return customer
      ? ok(customer)
      : err(appError('NOT_FOUND', `Customer ${id} not found`));
  }
}

const findDelivery = async (
  deliveries: DeliveryRepository,
  id: string,
): Promise<Result<Delivery, AppError>> => {
  const delivery = await deliveries.findById(id);
  return delivery
    ? ok(delivery)
    : err(appError('NOT_FOUND', `Delivery ${id} not found`));
};

@Injectable()
export class GetDeliveryUseCase {
  constructor(
    @Inject(DELIVERY_REPOSITORY)
    private readonly deliveries: DeliveryRepository,
  ) {}

  execute(id: string): Promise<Result<Delivery, AppError>> {
    return findDelivery(this.deliveries, id);
  }
}

@Injectable()
export class UpdateDeliveryAddressUseCase {
  constructor(
    @Inject(DELIVERY_REPOSITORY)
    private readonly deliveries: DeliveryRepository,
  ) {}

  execute(
    id: string,
    changes: Partial<DeliveryAddress>,
  ): Promise<Result<Delivery, AppError>> {
    return Railway.from(findDelivery(this.deliveries, id))
      .andThen((delivery) => this.ensureEditable(delivery))
      .map((delivery) => this.deliveries.save({ ...delivery, ...changes }))
      .toResult();
  }

  private ensureEditable(delivery: Delivery): Result<Delivery, AppError> {
    return canChangeAddress(delivery)
      ? ok(delivery)
      : err(
          appError(
            'CONFLICT',
            `A ${delivery.status} delivery can no longer be changed`,
          ),
        );
  }
}
