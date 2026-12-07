import { useLocale } from '@/i18n';

import { formatPrice } from '../format';

/** A price in the visitor's number format. */
export const ProductPrice = ({ value }: { value: number }): string => {
  const { locale } = useLocale();
  return formatPrice(value, locale);
};
