import { EAuditModule, EPermissionAction } from '@finny/shared';
import { Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ConfirmPassword } from '../../src/common/decorators/confirm-password.decorator';
import { RequirePermission } from '../../src/common/decorators/require-permission.decorator';

/**
 * A sensitive action that exists only in the suite: no story has attached the password
 * confirmation to a real one yet. `saves` counts how often the action went through.
 */
@Controller('probe')
export class ProbeController {
  static saves = 0;

  @RequirePermission(EAuditModule.Fin01, EPermissionAction.Update)
  @ConfirmPassword()
  @HttpCode(HttpStatus.NO_CONTENT)
  @Post('sensitive')
  sensitive(): void {
    ProbeController.saves += 1;
  }
}
