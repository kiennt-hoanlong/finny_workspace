/** Every price is in this currency: the backend stores a bare number. */
export const PRODUCT_CURRENCY = 'USD';

/** A price in the number format of `locale`. */
export const formatPrice = (price: number, locale: string): string =>
  new Intl.NumberFormat(locale, { style: 'currency', currency: PRODUCT_CURRENCY }).format(price);
