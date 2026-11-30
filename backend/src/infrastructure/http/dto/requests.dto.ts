import { ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsDefined,
  IsEmail,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import type { ProductSortField, SortOrder } from '../../../domain/pagination';
import { MAX_LINES_PER_ORDER } from '../../../domain/order';
import { MAX_UNITS_PER_ORDER } from '../../../domain/product';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

const toBoolean = ({ value }: { value: unknown }): unknown =>
  value === 'true' ? true : value === 'false' ? false : value;

export class ListProductsQueryDto {
  /** Page number, starting at 1. */
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  /** Items per page. */
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit: number = 12;

  /** Text searched in the name and the description. */
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(80)
  search?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(60)
  category?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  minPriceInCents?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  maxPriceInCents?: number;

  /** When true, only products with units available are returned. */
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  inStock?: boolean;

  @ApiPropertyOptional({ enum: ['name', 'price'], default: 'name' })
  @IsIn(['name', 'price'])
  sortBy: ProductSortField = 'name';

  @ApiPropertyOptional({ enum: ['asc', 'desc'], default: 'asc' })
  @IsIn(['asc', 'desc'])
  order: SortOrder = 'asc';
}

export class OrderItemDto {
  @IsUUID()
  productId!: string;

  /** @example 1 */
  @IsInt()
  @Min(1)
  @Max(MAX_UNITS_PER_ORDER)
  quantity!: number;
}

/** The products of a cart: between 1 and 10 lines, each product once. */
const OrderItems = (): PropertyDecorator => (target, property) => {
  IsArray()(target, property);
  ArrayMinSize(1)(target, property);
  ArrayMaxSize(MAX_LINES_PER_ORDER)(target, property);
  ArrayUnique((item: OrderItemDto) => item?.productId, {
    message: 'a product can only appear once in items',
  })(target, property);
  ValidateNested({ each: true })(target, property);
  Type(() => OrderItemDto)(target, property);
};

export class QuoteRequestDto {
  @OrderItems()
  items!: OrderItemDto[];
}

export class CustomerDto {
  /** @example Ada Lovelace */
  @Transform(trim)
  @IsString()
  @Length(3, 120)
  fullName!: string;

  /** @example ada@example.com */
  @Transform(trim)
  @IsEmail()
  @MaxLength(160)
  email!: string;

  /** @example +573001112233 */
  @Transform(trim)
  @Matches(/^\+?\d{7,15}$/, {
    message: 'phone must have 7 to 15 digits, optionally starting with +',
  })
  phone!: string;
}

export class DeliveryAddressDto {
  /** @example Calle 100 # 15-20, apto 301 */
  @Transform(trim)
  @IsString()
  @Length(5, 200)
  address!: string;

  /** @example Bogotá */
  @Transform(trim)
  @IsString()
  @Length(2, 80)
  city!: string;

  /** @example Cundinamarca */
  @Transform(trim)
  @IsString()
  @Length(2, 80)
  region!: string;

  /** @example 110111 */
  @IsOptional()
  @Transform(trim)
  @Matches(/^[A-Za-z0-9 -]{3,10}$/, {
    message: 'postalCode must have 3 to 10 letters or digits',
  })
  postalCode?: string;
}

export class UpdateDeliveryDto extends PartialType(DeliveryAddressDto) {}

export class CreateTransactionDto {
  @OrderItems()
  items!: OrderItemDto[];

  @IsDefined()
  @ValidateNested()
  @Type(() => CustomerDto)
  customer!: CustomerDto;

  @IsDefined()
  @ValidateNested()
  @Type(() => DeliveryAddressDto)
  delivery!: DeliveryAddressDto;
}

/**
 * The card is tokenized by the browser directly against the gateway, so the
 * card number and the CVC never reach this API.
 */
export class PayTransactionDto {
  /** Card token issued by the payment gateway. */
  @IsString()
  @Matches(/^[\w-]{8,120}$/, { message: 'cardToken is not a valid token' })
  cardToken!: string;

  /** @example VISA */
  @Matches(/^[A-Z_]{2,20}$/, { message: 'cardBrand is not valid' })
  cardBrand!: string;

  /** @example 4242 */
  @Matches(/^\d{4}$/, { message: 'cardLastFour must be 4 digits' })
  cardLastFour!: string;

  /** @example 1 */
  @IsInt()
  @Min(1)
  @Max(36)
  installments!: number;

  /** Acceptance token of the gateway terms shown to the customer. */
  @IsString()
  @Length(10, 4000)
  acceptanceToken!: string;

  /** Acceptance token of the personal data authorization. */
  @IsOptional()
  @IsString()
  @Length(10, 4000)
  personalDataAuthToken?: string;
}
