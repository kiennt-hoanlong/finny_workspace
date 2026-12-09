import { EAuditSource, EUserRole } from '@finny/shared';
import { composeAuditContext, composeSystemAuditContext } from './audit-context.decorator';

const user = { id: 'user-1', email: 'ada@example.com', role: EUserRole.User, sessionId: 's-1' };

describe('composeAuditContext', () => {
  it('names the caller, the address, the device and the request id of a signed-in request', () => {
    expect(
      composeAuditContext({
        user,
        ip: '113.190.25.14',
        id: 'request-1',
        headers: { 'user-agent': 'Chrome on Windows' },
      }),
    ).toEqual({
      source: EAuditSource.User,
      actorId: 'user-1',
      companyId: null,
      ip: '113.190.25.14',
      userAgent: 'Chrome on Windows',
      traceId: 'request-1',
      runBy: null,
    });
  });

  it('leaves empty what a request does not carry, as on the login route', () => {
    expect(composeAuditContext({ headers: {} })).toEqual({
      source: EAuditSource.User,
      actorId: null,
      companyId: null,
      ip: null,
      userAgent: null,
      traceId: expect.stringMatching(/^[0-9a-f-]{36}$/) as unknown,
      runBy: null,
    });
  });

  it.each([
    ['is missing', undefined],
    ['is not text', 42],
    ['is too long to store', 'x'.repeat(65)],
  ])('gives the operation a trace id of its own when the request id %s', (_case, id) => {
    const context = composeAuditContext({ headers: {}, id });

    expect(context.traceId).toMatch(/^[0-9a-f-]{36}$/);
    expect(composeAuditContext({ headers: {}, id }).traceId).not.toBe(context.traceId);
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
