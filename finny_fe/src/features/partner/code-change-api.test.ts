import {
  EApiErrorCode,
  ECompanyRole,
  EPartnerCodeChangeSkipReason,
  EPartnerCodeChangeStatus,
  EPartnerCodeChangeStepStatus,
} from '@finny/shared';
import { http, HttpResponse } from 'msw';

import { ApiContractError, hasErrorCode } from '@/lib';
import {
  partnerCodeChangeAtChiefAccountantFixture,
  partnerCodeChangeFixture,
  server,
} from '@/test-utils';

import {
  approvePartnerCodeChange,
  createPartnerCodeChange,
  getPartnerCodeChangeById,
  getPartnerCodeChangePreview,
  getPartnerCodeChangesWaitingForMe,
  getPendingPartnerCodeChange,
  rejectPartnerCodeChange,
  withdrawPartnerCodeChange,
} from './api';

describe('partner code change API', () => {
  it('sends a request for the partner and answers with it, waiting', async () => {
    let sent: unknown;
    let path = '';
    server.use(
      http.post('*/partners/:id/code-changes', async ({ request }) => {
        path = new URL(request.url).pathname;
        sent = await request.json();
        return HttpResponse.json(partnerCodeChangeFixture, { status: 201 });
      }),
    );
    const input = { newCode: 'DT00200', reason: partnerCodeChangeFixture.reason };

    const change = await createPartnerCodeChange({
      id: partnerCodeChangeFixture.partner.id,
      input,
    });

    expect(path).toMatch(/\/partners\/pt-126\/code-changes$/);
    expect(sent).toEqual(input);
    expect(change.status).toBe(EPartnerCodeChangeStatus.Pending);
    expect(change.steps.map(({ status }) => status)).toEqual([
      EPartnerCodeChangeStepStatus.Skipped,
      EPartnerCodeChangeStepStatus.Waiting,
    ]);
  });

  it('lists the requests waiting for the caller to decide', async () => {
    server.use(
      http.get('*/partner-code-changes/waiting-for-me', () =>
        HttpResponse.json([partnerCodeChangeAtChiefAccountantFixture]),
      ),
    );

    const changes = await getPartnerCodeChangesWaitingForMe();

    expect(changes.map(({ id, viewer }) => [id, viewer.decidableRole])).toEqual([
      [partnerCodeChangeAtChiefAccountantFixture.id, ECompanyRole.ChiefAccountant],
    ]);
  });

  it('reads a partner without a waiting request as null, enveloped or not', async () => {
    await expect(getPendingPartnerCodeChange('pt-1')).resolves.toBeNull();

    server.use(
      http.get('*/partners/:id/code-changes/pending', () =>
        HttpResponse.json({ success: true, data: null }),
      ),
    );
    await expect(getPendingPartnerCodeChange('pt-1')).resolves.toBeNull();

    server.use(
      http.get('*/partners/:id/code-changes/pending', () =>
        HttpResponse.json(partnerCodeChangeFixture),
      ),
    );
    await expect(getPendingPartnerCodeChange('pt-126')).resolves.toMatchObject({
      newCode: 'DT00200',
    });
  });

  it('reads a request by its id, and tells an unknown id by its code', async () => {
    const change = await getPartnerCodeChangeById(partnerCodeChangeAtChiefAccountantFixture.id);
    const error: unknown = await getPartnerCodeChangeById('pcc-404').catch(
      (caught: unknown) => caught,
    );

    expect(change.viewer.decidableRole).toBe(ECompanyRole.ChiefAccountant);
    expect(hasErrorCode(error, EApiErrorCode.NotFound)).toBe(true);
  });

  it('reads which steps a request of the caller would skip', async () => {
    const preview = await getPartnerCodeChangePreview();

    expect(preview.steps.map(({ skipReason }) => skipReason)).toEqual([
      EPartnerCodeChangeSkipReason.SubmitterHoldsRole,
      null,
    ]);
  });

  it('names the step it decides, with the reason of a rejection', async () => {
    const sent: unknown[] = [];
    server.use(
      http.post<{ id: string; command: string }>(
        '*/partner-code-changes/:id/:command',
        async ({ params, request }) => {
          const text = await request.text();
          const body: unknown = text === '' ? null : JSON.parse(text);
          sent.push([params.id, params.command, body]);
          return HttpResponse.json(partnerCodeChangeFixture);
        },
      ),
    );
    const { id } = partnerCodeChangeAtChiefAccountantFixture;
    const reject = { role: ECompanyRole.ChiefAccountant, reason: 'Mã đã dành cho nhóm khác' };

    await approvePartnerCodeChange({ id, input: { role: ECompanyRole.ChiefAccountant } });
    await rejectPartnerCodeChange({ id, input: reject });
    await withdrawPartnerCodeChange(partnerCodeChangeFixture.id);

    expect(sent).toEqual([
      [id, 'approve', { role: ECompanyRole.ChiefAccountant }],
      [id, 'reject', reject],
      [partnerCodeChangeFixture.id, 'withdraw', null],
    ]);
  });

  it('tells a step someone else decided first by its code', async () => {
    server.use(
      http.post('*/partner-code-changes/:id/approve', () =>
        HttpResponse.json({ code: EApiErrorCode.PartnerCodeChangeDecided }, { status: 409 }),
      ),
    );

    const error: unknown = await approvePartnerCodeChange({
      id: partnerCodeChangeFixture.id,
      input: { role: ECompanyRole.Ceo },
    }).catch((caught: unknown) => caught);

    expect(hasErrorCode(error, EApiErrorCode.PartnerCodeChangeDecided)).toBe(true);
  });

  it('refuses a step for a role the approval has no step of', async () => {
    const [firstStep] = partnerCodeChangeFixture.steps;
    server.use(
      http.get('*/partner-code-changes/:id', () =>
        HttpResponse.json({
          ...partnerCodeChangeFixture,
          steps: [{ ...firstStep, role: ECompanyRole.Accountant }],
        }),
      ),
    );

    await expect(getPartnerCodeChangeById(partnerCodeChangeFixture.id)).rejects.toBeInstanceOf(
      ApiContractError,
    );
  });
});
