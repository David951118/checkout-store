export interface Customer {
  id: string;
  fullName: string;
  email: string;
  phone: string;
}

export const normalizeEmail = (email: string): string =>
  email.trim().toLowerCase();
