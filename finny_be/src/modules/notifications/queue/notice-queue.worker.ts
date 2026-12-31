import { Injectable, OnApplicationBootstrap } from '@nestjs/common';
import { NoticeQueueService } from './notice-queue.service';

/** Starts the queue of notices as the server starts. */
@Injectable()
export class NoticeQueueWorker implements OnApplicationBootstrap {
  constructor(private readonly queue: NoticeQueueService) {}

  onApplicationBootstrap(): void {
    this.queue.start();
  }
}
