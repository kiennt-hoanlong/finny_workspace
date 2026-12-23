import { Module } from '@nestjs/common';
import { ReportLineLookupService } from './report-line-lookup.service';

/** Apart from the screen of UC 4.5, for the modules that only name or check a line of a statement. */
@Module({
  providers: [ReportLineLookupService],
  exports: [ReportLineLookupService],
})
export class ReportLineLookupModule {}
