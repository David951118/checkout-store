import { HttpException, HttpStatus } from '@nestjs/common';
import { AppError, ErrorKind } from '../../domain/errors';
import { Result } from '../../shared/result';

const STATUS_BY_KIND: Record<ErrorKind, HttpStatus> = {
  VALIDATION: HttpStatus.BAD_REQUEST,
  NOT_FOUND: HttpStatus.NOT_FOUND,
  CONFLICT: HttpStatus.CONFLICT,
  INSUFFICIENT_STOCK: HttpStatus.CONFLICT,
  GATEWAY: HttpStatus.BAD_GATEWAY,
};

/** End of the railway: a failure becomes the matching HTTP error. */
export const unwrap = <T>(result: Result<T, AppError>): T => {
  if (result.ok) {
    return result.value;
  }
  const { kind, message } = result.error;
  const statusCode = STATUS_BY_KIND[kind];
  throw new HttpException({ statusCode, error: kind, message }, statusCode);
};
