import { Module } from '@nestjs/common';
import { ControlSettingValuesService } from './control-setting-values.service';

/**
 * Reads the control settings in force. Kept apart from `ControlSettingsModule`, which sends
 * changes to the CEO, so the approvals and the reminders read it without a cycle.
 */
@Module({
  providers: [ControlSettingValuesService],
  exports: [ControlSettingValuesService],
})
export class ControlSettingValuesModule {}
