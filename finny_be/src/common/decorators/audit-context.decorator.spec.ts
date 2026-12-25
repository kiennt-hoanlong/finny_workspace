import { EAuditSource, EUserRole } from '@finny/shared';
import {
  composeAuditContext,
  composeSystemAuditContext,
  IAuditRequest,
} from './audit-context.decorator';

const user = {
  id: 'user-1',
  email: 'ada@example.com',
  role: EUserRole.User,
  sessionId: 's-1',
  mustChangePassword: false,
  activeCompanyId: 'company-1',
  hasResigned: false,
};

describe('composeAuditContext', () => {
  it('names the caller, the working company, the address and the device of a signed-in request', () => {
    expect(
      composeAuditContext({
        user,
        ip: '113.190.25.14',
        headers: { 'user-agent': 'Chrome on Windows' },
      }),
    ).toEqual({
      source: EAuditSource.User,
      actorId: 'user-1',
      companyId: 'company-1',
      ip: '113.190.25.14',
      userAgent: 'Chrome on Windows',
      traceId: expect.stringMatching(/^[0-9a-f-]{36}$/) as unknown,
      runBy: null,
    });
  });

  it('leaves empty what a request does not carry, as on the login route', () => {
    expect(composeAuditContext({ headers: {} })).toMatchObject({
      actorId: null,
      companyId: null,
      ip: null,
      userAgent: null,
    });
  });

  it('gives one request one trace id, and every request its own', () => {
    const request = { headers: {} };

    const first = composeAuditContext(request).traceId;

    expect(composeAuditContext(request).traceId).toBe(first);
    expect(composeAuditContext({ headers: {} }).traceId).not.toBe(first);
  });

  it('never takes the trace id from what the caller sent', () => {
    const request: IAuditRequest & { id: string } = {
      headers: { 'x-request-id': 'abc' } as IAuditRequest['headers'],
      id: 'abc',
    };

    expect(composeAuditContext(request).traceId).not.toBe('abc');
  });
});

describe('composeSystemAuditContext', () => {
  it('names no person, address or device, and gets a trace id of its own', () => {
    const context = composeSystemAuditContext(EAuditSource.Schedule);

    expect(context).toMatchObject({
      source: EAuditSource.Schedule,
      actorId: null,
      companyId: null,
      ip: null,
      userAgent: null,
      runBy: null,
    });
    expect(context.traceId).toMatch(/^[0-9a-f-]{36}$/);
    expect(composeSystemAuditContext(EAuditSource.Schedule).traceId).not.toBe(context.traceId);
  });

  it('names who ran an administration command and under which document', () => {
    expect(
      composeSystemAuditContext(EAuditSource.AdminCommand, 'Lead developer, 05/2027/VB-HL').runBy,
    ).toBe('Lead developer, 05/2027/VB-HL');
  });
});
