import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TEnv } from '../../../config/env.schema';

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

/** FIN-04 "Các số cài đặt sẵn của yêu cầu 8", in the units the queue counts in. */
export interface INoticeSettings {
  /** Automatic retries Lark may leave unanswered, the first send not counted. */
  retryLimit: number;
  /** From a failed try to the next one. */
  retryMs: number;
  /** How long a notice Lark did not answer is sent again on its own. */
  unknownMs: number;
  /** Sends in a row that reach nobody before sending is paused. */
  pauseAfterFailures: number;
  /** How long a pause because Lark is silent lasts before administrators are warned. */
  pauseWarningMs: number;
  /** Between two tries while paused. */
  probeMs: number;
  /** How long a notice may wait before it fails. */
  waitingMs: number;
  /** How long a notice waits for its locked recipient. */
  lockedMs: number;
  resendBatchSize: number;
  retentionYears: number;
}

/** The numbers of the queue, read once: a new value applies from the next start. */
@Injectable()
export class NoticeSettings implements INoticeSettings {
  readonly retryLimit: number;

  readonly retryMs: number;

  readonly unknownMs: number;

  readonly pauseAfterFailures: number;

  readonly pauseWarningMs: number;

  readonly probeMs: number;

  readonly waitingMs: number;

  readonly lockedMs: number;

  readonly resendBatchSize: number;

  readonly retentionYears: number;

  constructor(config: ConfigService<TEnv, true>) {
    this.retryLimit = config.get('NOTICE_RETRY_LIMIT', { infer: true });
    this.retryMs = config.get('NOTICE_RETRY_MINUTES', { infer: true }) * MINUTE_MS;
    this.unknownMs = config.get('NOTICE_UNKNOWN_MINUTES', { infer: true }) * MINUTE_MS;
    this.pauseAfterFailures = config.get('NOTICE_PAUSE_AFTER_FAILURES', { infer: true });
    this.pauseWarningMs = config.get('NOTICE_PAUSE_WARNING_MINUTES', { infer: true }) * MINUTE_MS;
    this.probeMs = config.get('NOTICE_PAUSE_PROBE_MINUTES', { infer: true }) * MINUTE_MS;
    this.waitingMs = config.get('NOTICE_WAITING_HOURS', { infer: true }) * HOUR_MS;
    this.lockedMs = config.get('NOTICE_LOCKED_DAYS', { infer: true }) * DAY_MS;
    this.resendBatchSize = config.get('NOTICE_RESEND_BATCH_SIZE', { infer: true });
    this.retentionYears = config.get('NOTICE_RETENTION_YEARS', { infer: true });
  }
}
