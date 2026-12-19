import {
  EApiErrorCode,
  EJournalIssueCode,
  EJournalIssueSeverity,
  IApiErrorResponse,
  IJournalIssue,
} from '@finny/shared';
import {
  ArgumentsHost,
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpException,
  HttpStatus,
  INestApplication,
  Logger,
  NotFoundException,
  Post,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { ThrottlerException, ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { Prisma } from '@prisma/client';
import { LoginDto } from '../../modules/auth/dto/login.dto';
import { AppException } from '../exceptions/app.exception';
import { TooManyLoginAttemptsException } from '../exceptions/too-many-login-attempts.exception';
import { AllExceptionsFilter } from './all-exceptions.filter';

interface IScene {
  method?: string;
  url?: string;
  requestId?: unknown;
  /** Headers already on the response when the exception reaches the filter. */
  responseHeaders?: Record<string, string>;
}

interface IOutcome {
  status: number | undefined;
  body: IApiErrorResponse;
  /** Response headers after the filter ran, by lower-case name. */
  headers: Record<string, string>;
}

/** Runs the filter on `exception` and returns what it wrote to the response. */
const answerTo = (exception: unknown, scene: IScene = {}): IOutcome => {
  const headers = new Map(
    Object.entries(scene.responseHeaders ?? {}).map(([name, value]) => [name.toLowerCase(), value]),
  );
  const json = jest.fn<void, [IApiErrorResponse]>();
  const status = jest.fn<{ json: typeof json }, [number]>(() => ({ json }));
  const response = {
    getHeader: (name: string) => headers.get(name.toLowerCase()),
    setHeader: (name: string, value: string) => headers.set(name.toLowerCase(), value),
    status,
  };
  const url = scene.url ?? '/api/v1/users';
  const request = { method: scene.method ?? 'GET', url, originalUrl: url, id: scene.requestId };
  const host = {
    switchToHttp: () => ({ getRequest: () => request, getResponse: () => response }),
  } as unknown as ArgumentsHost;

  new AllExceptionsFilter().catch(exception, host);

  const body = json.mock.calls[0]?.[0];
  if (!body) {
    throw new Error('The filter sent no body');
  }
  return { status: status.mock.calls[0]?.[0], body, headers: Object.fromEntries(headers) };
};

const prismaError = (code: string): Prisma.PrismaClientKnownRequestError =>
  new Prisma.PrismaClientKnownRequestError('Unique constraint failed on users_email_key', {
    code,
    clientVersion: Prisma.prismaVersion.client,
  });

describe('AllExceptionsFilter', () => {
  // A 5xx is logged with its stack. That is not what these tests look at.
  beforeEach(() => jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined));
  afterEach(() => jest.restoreAllMocks());

  describe('an AppException', () => {
    it('keeps the code of its business rule, not the one its status would get', () => {
      const { status, body, headers } = answerTo(
        new AppException(HttpStatus.CONFLICT, EApiErrorCode.EmailTaken, 'Email already in use'),
      );

      expect(status).toBe(409);
      expect(body).toMatchObject({
        success: false,
        statusCode: 409,
        code: EApiErrorCode.EmailTaken,
        message: 'Email already in use',
      });
      expect(body).not.toHaveProperty('retryAfterSeconds');
      expect(headers).not.toHaveProperty('retry-after');
    });

    it('sends its wait both in the body and as the Retry-After header', () => {
      const { status, body, headers } = answerTo(
        new AppException(
          HttpStatus.TOO_MANY_REQUESTS,
          EApiErrorCode.LoginLocked,
          'Please wait 42 seconds',
          { retryAfterSeconds: 42 },
        ),
      );

      expect(status).toBe(429);
      expect(body).toMatchObject({ code: EApiErrorCode.LoginLocked, retryAfterSeconds: 42 });
      expect(headers['retry-after']).toBe('42');
    });

    it('sends every rejected field with its code and what its message quotes', () => {
      const fieldErrors = [
        { field: 'code', code: EApiErrorCode.FieldRequired, mentions: [] },
        { field: 'taxCode', code: EApiErrorCode.CompanyTaxCodeTaken, mentions: ['MDR'] },
      ];

      const { status, body } = answerTo(
        new AppException(HttpStatus.BAD_REQUEST, EApiErrorCode.FieldsRejected, 'Rejected', {
          fieldErrors,
        }),
      );

      expect(status).toBe(400);
      expect(body).toMatchObject({ code: EApiErrorCode.FieldsRejected, fieldErrors });
      expect(body).not.toHaveProperty('mentions');
    });

    it('sends what the message of a refusal quotes', () => {
      const { body } = answerTo(
        new AppException(HttpStatus.CONFLICT, EApiErrorCode.CompanyParentInactive, 'Inactive', {
          mentions: ['MDR'],
        }),
      );

      expect(body).toMatchObject({ code: EApiErrorCode.CompanyParentInactive, mentions: ['MDR'] });
      expect(body).not.toHaveProperty('fieldErrors');
    });

    it('sends everything that is wrong at once, each entry as it was thrown', () => {
      const details: IJournalIssue[] = [
        {
          code: EJournalIssueCode.EntryUnbalanced,
          severity: EJournalIssueSeverity.Error,
          params: { difference: 3_000_000 },
        },
        {
          code: EJournalIssueCode.LineFundSourceRequired,
          severity: EJournalIssueSeverity.Error,
          lineNo: 2,
          field: 'fundSourceId',
        },
      ];

      const { status, body } = answerTo(
        new AppException(
          HttpStatus.UNPROCESSABLE_ENTITY,
          EApiErrorCode.JournalEntryPostBlocked,
          'Blocked',
          { details },
        ),
      );

      expect(status).toBe(422);
      expect(body).toMatchObject({ code: EApiErrorCode.JournalEntryPostBlocked, details });
      expect(body).not.toHaveProperty('mentions');
    });

    it('says how many wrong passwords started a lock, so the message needs no fixed number (3b)', () => {
      const until = new Date(Date.now() + 60_000);

      const started = answerTo(
        new TooManyLoginAttemptsException(EApiErrorCode.LoginLockStarted, until, 3),
      ).body;
      const running = answerTo(
        new TooManyLoginAttemptsException(EApiErrorCode.LoginLocked, until),
      ).body;

      expect(started).toMatchObject({ code: EApiErrorCode.LoginLockStarted, failedAttempts: 3 });
      expect(running).not.toHaveProperty('failedAttempts');
    });
  });

  describe('a plain HttpException', () => {
    it.each([
      [401, EApiErrorCode.Unauthenticated, new UnauthorizedException()],
      [403, EApiErrorCode.Forbidden, new ForbiddenException()],
      [404, EApiErrorCode.NotFound, new NotFoundException()],
      [429, EApiErrorCode.RateLimited, new ThrottlerException()],
      [502, EApiErrorCode.UpstreamUnavailable, new HttpException('Mail server is down', 502)],
    ])('with status %i gets the code %s', (statusCode, code, exception) => {
      const { status, body } = answerTo(exception);

      expect(status).toBe(statusCode);
      expect(body).toMatchObject({ success: false, statusCode, code });
    });

    it('keeps the message it was thrown with', () => {
      expect(answerTo(new NotFoundException('User not found')).body.message).toBe('User not found');
      expect(answerTo(new HttpException('Mail server is down', 502)).body.message).toBe(
        'Mail server is down',
      );
    });

    it('reports what ValidationPipe rejected as VALIDATION_FAILED, one entry per field', () => {
      const rejected = ['email must be an email', 'password should not be empty'];

      const { status, body } = answerTo(new BadRequestException(rejected));

      expect(status).toBe(400);
      expect(body).toMatchObject({
        code: EApiErrorCode.ValidationFailed,
        message: 'Bad Request',
        errors: rejected,
      });
    });

    it('stays BAD_REQUEST, without a list, for a 400 that carries one message', () => {
      const { body } = answerTo(new BadRequestException('Validation failed (uuid is expected)'));

      expect(body.code).toBe(EApiErrorCode.BadRequest);
      expect(body.message).toBe('Validation failed (uuid is expected)');
      expect(body).not.toHaveProperty('errors');
    });
  });

  describe('a 429 from the rate limiter', () => {
    it('copies the Retry-After header the limiter already set into retryAfterSeconds', () => {
      const { body, headers } = answerTo(new ThrottlerException(), {
        responseHeaders: { 'Retry-After': '30' },
      });

      expect(body).toMatchObject({ code: EApiErrorCode.RateLimited, retryAfterSeconds: 30 });
      expect(headers['retry-after']).toBe('30');
    });

    it('leaves retryAfterSeconds out when nothing says how long the wait is', () => {
      expect(answerTo(new ThrottlerException()).body).not.toHaveProperty('retryAfterSeconds');
    });

    it('reads the header for a 429 only: on another status it is not a wait to report', () => {
      const { body } = answerTo(new NotFoundException(), {
        responseHeaders: { 'Retry-After': '30' },
      });

      expect(body).not.toHaveProperty('retryAfterSeconds');
    });
  });

  describe('an error of the JSON body parser', () => {
    /** What body-parser passes on for a body over its limit (`http-errors`). */
    const tooLarge = (): Error =>
      Object.assign(new Error('request entity too large'), {
        status: 413,
        statusCode: 413,
        expose: true,
        type: 'entity.too.large',
      });

    it('answers an import of partners too large with PARTNER_IMPORT_TOO_LARGE', () => {
      const { status, body } = answerTo(tooLarge(), {
        method: 'POST',
        url: '/api/v1/partner-imports',
      });

      expect(status).toBe(413);
      expect(body).toMatchObject({ statusCode: 413, code: EApiErrorCode.PartnerImportTooLarge });
    });

    it('answers a fiscal year file too large with FISCAL_YEAR_FILE_TOO_LARGE (5g, 3e)', () => {
      const { status, body } = answerTo(tooLarge(), {
        method: 'POST',
        url: '/api/v1/fiscal-years/files',
      });

      expect(status).toBe(413);
      expect(body).toMatchObject({ statusCode: 413, code: EApiErrorCode.FiscalYearFileTooLarge });
    });

    it('answers any other body too large with its status, not a 500', () => {
      const { status, body } = answerTo(tooLarge(), { method: 'POST', url: '/api/v1/partners' });

      expect(status).toBe(413);
      expect(body).toMatchObject({
        code: EApiErrorCode.BadRequest,
        message: 'request entity too large',
      });
    });
  });

  describe('a Prisma error nobody handled', () => {
    it.each([
      ['P2002', 409, EApiErrorCode.Conflict],
      ['P2025', 404, EApiErrorCode.NotFound],
    ])('%s becomes %i %s, without the database message', (prismaCode, statusCode, code) => {
      const { status, body } = answerTo(prismaError(prismaCode));

      expect(status).toBe(statusCode);
      expect(body).toMatchObject({ statusCode, code });
      expect(body.message).not.toContain('users_email_key');
    });
  });

  describe('anything else', () => {
    it.each([
      ['an Error', new Error('connect ECONNREFUSED 10.0.0.5:5432 users_email_key')],
      ['a value that is not an Error', 'users_email_key'],
      ['a Prisma error with another code', prismaError('P2003')],
    ])('%s becomes a 500 with a generic message that leaks nothing', (_case, thrown) => {
      const { status, body } = answerTo(thrown);

      expect(status).toBe(500);
      expect(body).toMatchObject({
        success: false,
        statusCode: 500,
        code: EApiErrorCode.Internal,
        message: 'Internal server error',
      });
      expect(JSON.stringify(body)).not.toContain('users_email_key');
    });
  });

  describe('the request it answers', () => {
    it('gives its path and its id to the body, with the time of the answer', () => {
      const { body } = answerTo(new NotFoundException(), {
        url: '/api/v1/users/42?full=1',
        requestId: 'req-42',
      });

      expect(body.path).toBe('/api/v1/users/42?full=1');
      expect(body.requestId).toBe('req-42');
      expect(new Date(body.timestamp).toISOString()).toBe(body.timestamp);
    });

    it('has no requestId when the request carries no string id', () => {
      expect(answerTo(new NotFoundException(), { requestId: 7 }).body.requestId).toBeUndefined();
    });
  });
});

const LIMIT = 2;

@Controller('probe')
class ProbeController {
  @Get()
  ping(): { ok: boolean } {
    return { ok: true };
  }

  @Post()
  echo(@Body() dto: LoginDto): { email: string } {
    return { email: dto.email };
  }
}

/**
 * The unit tests above hand the filter what ValidationPipe and the rate limiter are believed to
 * throw. These two run the real ones over HTTP, so an upgrade that changes either shows up here.
 */
describe('AllExceptionsFilter behind the real ValidationPipe and ThrottlerGuard', () => {
  let app: INestApplication;
  let url: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ThrottlerModule.forRoot({ throttlers: [{ ttl: 60_000, limit: LIMIT }] })],
      controllers: [ProbeController],
      providers: [
        { provide: APP_FILTER, useClass: AllExceptionsFilter },
        { provide: APP_GUARD, useClass: ThrottlerGuard },
      ],
    }).compile();
    app = moduleRef.createNestApplication({ logger: false });
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
    );
    await app.listen(0, '127.0.0.1');
    url = `${await app.getUrl()}/probe`;
  });

  afterAll(() => app.close());

  it('answers a body the ValidationPipe rejects with VALIDATION_FAILED and the rejected fields', async () => {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: '   ', password: '' }),
    });
    const body = (await response.json()) as IApiErrorResponse;

    expect(response.status).toBe(400);
    expect(body).toMatchObject({ success: false, code: EApiErrorCode.ValidationFailed });
    expect(body.errors).toEqual([
      expect.stringContaining('email'),
      expect.stringContaining('password'),
    ]);
  });

  it('answers a rate-limited request with RATE_LIMITED and the wait the limiter put in Retry-After', async () => {
    let response = await fetch(url);
    for (let request = 0; request < LIMIT; request += 1) {
      response = await fetch(url);
    }
    const body = (await response.json()) as IApiErrorResponse;

    expect(response.status).toBe(429);
    expect(body).toMatchObject({ success: false, code: EApiErrorCode.RateLimited, path: '/probe' });
    expect(body.retryAfterSeconds).toBeGreaterThan(0);
    expect(response.headers.get('retry-after')).toBe(String(body.retryAfterSeconds));
  });
});
