import { parseNumberingPattern } from '@finny/shared';
import { ValidateBy } from 'class-validator';

/**
 * FIN-02 QT-71 a: a numbering pattern holds only the parts and the separators; anything else is a
 * malformed request. What breaks a rule of 4.17 (5a to 5f, 5h) is answered by the service.
 */
export const IsNumberingPattern = (): PropertyDecorator =>
  ValidateBy({
    name: 'isNumberingPattern',
    validator: {
      validate: (value: unknown): boolean =>
        typeof value === 'string' && parseNumberingPattern(value) !== null,
      defaultMessage: (): string => '$property must be built of the numbering parts and separators',
    },
  });
