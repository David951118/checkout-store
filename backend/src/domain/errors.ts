export type ErrorKind =
  | 'VALIDATION'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'INSUFFICIENT_STOCK'
  | 'GATEWAY';

export interface AppError {
  readonly kind: ErrorKind;
  readonly message: string;
}

export const appError = (kind: ErrorKind, message: string): AppError => ({
  kind,
  message,
});
