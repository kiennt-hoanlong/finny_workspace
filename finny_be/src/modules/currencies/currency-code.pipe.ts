import { CURRENCY_CODE_PATTERN } from '@finny/shared';
import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';

/** A path parameter that is a currency code (QT-52 a), refused before any query. */
@Injectable()
export class CurrencyCodePipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!CURRENCY_CODE_PATTERN.test(value)) {
      throw new BadRequestException('Invalid currency code');
    }
    return value;
  }
}
