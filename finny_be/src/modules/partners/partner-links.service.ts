import { partnerCodeChangePagePath, partnerMergeSuggestionPagePath } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TEnv } from '../../config/env.schema';

/**
 * The pages of the web application the notices of FIN-03 link to (FIN-04: a message carries the
 * link of what it is about). Each is `null` when the address of the application is not set.
 */
@Injectable()
export class PartnerLinksService {
  private readonly webAppUrl: string;

  constructor(config: ConfigService<TEnv, true>) {
    this.webAppUrl = config.get('WEB_APP_URL', { infer: true });
  }

  /** The page of a code change request (QT-24.4 c). */
  codeChange(changeId: string): string | null {
    return this.toLink(partnerCodeChangePagePath(changeId));
  }

  /** The page of a merge suggestion, where a merge confirmed is read (QT-13.7 b). */
  mergeSuggestion(suggestionId: string): string | null {
    return this.toLink(partnerMergeSuggestionPagePath(suggestionId));
  }

  private toLink(path: string): string | null {
    return this.webAppUrl === '' ? null : `${this.webAppUrl}${path}`;
  }
}
