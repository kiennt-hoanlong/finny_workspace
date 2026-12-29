import { Module } from '@nestjs/common';
import { NotificationsModule } from './notifications.module';
import { NoticeQueueWorker } from './queue/notice-queue.worker';

/**
 * The background work of the notices. Only the server imports it: a module a command line tool
 * loads must start nothing that would be cut off when the command ends.
 */
@Module({
  imports: [NotificationsModule],
  providers: [NoticeQueueWorker],
})
export class NoticeWorkerModule {}
