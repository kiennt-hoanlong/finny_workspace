import { ConfigService } from '@nestjs/config';
import { TEnv } from '../config/env.schema';
import { composeNoticeCard } from './lark-card';
import { LarkClient } from './lark-client';
import { ELarkFailure, LarkError } from './lark-error';
import { LarkService } from './lark.service';

const refusal = (kind: LarkError['kind'], code: number): LarkError =>
  new LarkError(`Lark ${code}`, kind, code);

describe('LarkService', () => {
  const client = {
    isConfigured: true,
    appId: 'cli_a61f0c',
    credentials: { client_id: 'cli_a61f0c', client_secret: 'app-secret' },
    call: jest.fn<Promise<unknown>, [{ path: string; body?: unknown; as?: unknown }]>(),
  };
  const service = new LarkService(
    client as unknown as LarkClient,
    { get: () => 'https://accounts.larksuite.com' } as unknown as ConfigService<TEnv, true>,
  );

  beforeEach(() => {
    client.call.mockReset();
  });

  describe('a message', () => {
    const sent = { code: 0, msg: 'success', data: { message_id: 'om_8f2c41d7' } };

    it('goes as a card to a union id, under the key that makes Lark post it once', async () => {
      client.call.mockResolvedValue(sent);
      const card = composeNoticeCard({
        tag: { text: 'Việc cần xử lý', color: 'orange' },
        title: 'Finny: nhớ đổi mã bên MISA',
        body: 'Nhớ đổi mã này bên MISA của Hoàn Long: DT00126 thành DT00200',
        button: null,
      });

      await expect(
        service.sendCard({ receiveIdType: 'union_id', receiveId: 'on_1001', card, uuid: 'key-1' }),
      ).resolves.toEqual({ messageId: 'om_8f2c41d7' });

      expect(client.call).toHaveBeenCalledWith(
        expect.objectContaining({
          method: 'POST',
          path: '/open-apis/im/v1/messages?receive_id_type=union_id',
          body: {
            receive_id: 'on_1001',
            msg_type: 'interactive',
            content: JSON.stringify(card),
            uuid: 'key-1',
          },
        }),
      );
    });

    it('goes as text too', async () => {
      client.call.mockResolvedValue(sent);

      await service.sendText({ receiveIdType: 'email', receiveId: 'qc@mindra.vn', text: 'Chào' });

      expect(client.call.mock.calls[0]?.[0].body).toEqual({
        receive_id: 'qc@mindra.vn',
        msg_type: 'text',
        content: JSON.stringify({ text: 'Chào' }),
      });
    });

    it('is refused before anything is asked when its key is longer than Lark takes', async () => {
      await expect(
        service.sendText({
          receiveIdType: 'email',
          receiveId: 'qc@mindra.vn',
          text: 'Chào',
          uuid: 'x'.repeat(51),
        }),
      ).rejects.toMatchObject({ kind: ELarkFailure.Refused });
      expect(client.call).not.toHaveBeenCalled();
    });

    it('may be there when Lark says yes without naming it', async () => {
      client.call.mockResolvedValue({ code: 0, msg: 'success' });

      await expect(
        service.sendText({ receiveIdType: 'email', receiveId: 'qc@mindra.vn', text: 'Chào' }),
      ).rejects.toMatchObject({ kind: ELarkFailure.Silent });
    });
  });

  describe('an account looked up by email', () => {
    const ids = (userId?: string) => ({
      code: 0,
      msg: '',
      data: { user_list: [{ user_id: userId }] },
    });

    it('comes with both ids, the name and the email', async () => {
      client.call
        .mockResolvedValueOnce(ids('ou_3b7e92a1'))
        .mockResolvedValueOnce(ids('on_3b7e92a1'))
        .mockResolvedValueOnce({
          code: 0,
          msg: '',
          data: {
            user: { name: 'Kế toán trưởng', email: '', enterprise_email: 'ktt@hoanlong.vn' },
          },
        });

      await expect(service.findAccountByEmail('ktt@hoanlong.vn')).resolves.toEqual({
        openId: 'ou_3b7e92a1',
        unionId: 'on_3b7e92a1',
        name: 'Kế toán trưởng',
        email: 'ktt@hoanlong.vn',
      });
      expect(client.call.mock.calls[0]?.[0]).toMatchObject({
        path: '/open-apis/contact/v3/users/batch_get_id?user_id_type=open_id',
        body: { emails: ['ktt@hoanlong.vn'], include_resigned: false },
      });
    });

    it('is nobody when Lark shows the app no account for the email', async () => {
      client.call.mockResolvedValueOnce(ids());

      await expect(service.findAccountByEmail('ai@hoanlong.vn')).resolves.toBeNull();
      expect(client.call).toHaveBeenCalledTimes(1);
    });

    it('comes without a name when the app may not read profiles', async () => {
      client.call
        .mockResolvedValueOnce(ids('ou_1'))
        .mockResolvedValueOnce(ids('on_1'))
        .mockRejectedValueOnce(refusal(ELarkFailure.Permission, 99991672));

      await expect(service.findAccountByEmail('ktt@hoanlong.vn')).resolves.toEqual({
        openId: 'ou_1',
        unionId: 'on_1',
        name: null,
        email: null,
      });
    });
  });

  describe('signing in', () => {
    it('sends the person to the sign-in page of Lark with the state and the PKCE challenge', () => {
      const url = new URL(
        service.composeAuthorizeUrl({
          redirectUri: 'https://finny.test/lark-link/return',
          state: 'state-1',
          codeChallenge: 'challenge-1',
        }),
      );

      expect(`${url.origin}${url.pathname}`).toBe(
        'https://accounts.larksuite.com/open-apis/authen/v1/authorize',
      );
      expect(Object.fromEntries(url.searchParams)).toEqual({
        client_id: 'cli_a61f0c',
        redirect_uri: 'https://finny.test/lark-link/return',
        scope: 'contact:user.base:readonly contact:user.email:readonly',
        state: 'state-1',
        code_challenge: 'challenge-1',
        code_challenge_method: 'S256',
      });
    });

    it('exchanges a code for who signed in, as that user', async () => {
      client.call
        .mockResolvedValueOnce({ code: 0, msg: '', access_token: 'u-token' })
        .mockResolvedValueOnce({
          code: 0,
          msg: '',
          data: {
            open_id: 'ou_1009',
            union_id: 'on_1009',
            tenant_key: 'tenant-1',
            name: 'Trưởng bộ phận QC',
            email: 'qc.lark@mindra.vn',
          },
        });

      await expect(
        service.exchangeCode({
          code: 'code-1',
          redirectUri: 'https://finny.test/lark-link/return',
          codeVerifier: 'verifier-1',
        }),
      ).resolves.toEqual({
        openId: 'ou_1009',
        unionId: 'on_1009',
        tenantKey: 'tenant-1',
        name: 'Trưởng bộ phận QC',
        email: 'qc.lark@mindra.vn',
      });
      expect(client.call.mock.calls[0]?.[0]).toMatchObject({
        path: '/open-apis/authen/v2/oauth/token',
        as: 'nobody',
        body: {
          grant_type: 'authorization_code',
          client_id: 'cli_a61f0c',
          client_secret: 'app-secret',
          code: 'code-1',
          redirect_uri: 'https://finny.test/lark-link/return',
          code_verifier: 'verifier-1',
        },
      });
      expect(client.call.mock.calls[1]?.[0]).toMatchObject({
        path: '/open-apis/authen/v1/user_info',
        as: { userToken: 'u-token' },
      });
    });

    it('takes an account without an email as it is', async () => {
      client.call
        .mockResolvedValueOnce({ code: 0, msg: '', access_token: 'u-token' })
        .mockResolvedValueOnce({
          code: 0,
          msg: '',
          data: { open_id: 'ou_1', union_id: 'on_1', tenant_key: 't', name: 'A', email: '' },
        });

      await expect(service.exchangeCode({ code: 'code-1' })).resolves.toMatchObject({
        email: null,
      });
    });
  });

  it('asks which organisation the app belongs to once', async () => {
    client.call.mockResolvedValue({
      code: 0,
      msg: '',
      data: { tenant: { tenant_key: 'tenant-1' } },
    });

    await expect(service.findTenantKey()).resolves.toBe('tenant-1');
    await expect(service.findTenantKey()).resolves.toBe('tenant-1');
    expect(client.call).toHaveBeenCalledTimes(1);
  });

  it('signs an account out of its phones only', async () => {
    client.call.mockResolvedValue({ code: 0, msg: '' });

    await service.logoutPhones('ou_1009');

    expect(client.call.mock.calls[0]?.[0]).toMatchObject({
      path: '/open-apis/passport/v1/sessions/logout?user_id_type=open_id',
      body: { user_id: 'ou_1009', terminal_type: [3, 4] },
    });
  });
});
