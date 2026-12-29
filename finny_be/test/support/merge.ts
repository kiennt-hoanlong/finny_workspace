import { IPartner } from '@finny/shared';
import { CompanyRole } from '@prisma/client';
import { createCompany, registerAt } from './actors';
import { ITestApp } from './app';
import { allowPartnerDirectory } from './partners';
import { createPartnerMergeSuggestionResultSchema } from './schemas';

/**
 * Merges `merged` into `kept` as UC 4.9 does: a suggestion, confirmed by an accountant of a
 * company made for the purpose. For the suites about what a merge leaves behind.
 * `verificationNote`: needed when the two have different tax codes or ID numbers.
 */
export const mergeThroughSuggestion = async (
  app: ITestApp,
  kept: Pick<IPartner, 'id' | 'code'>,
  merged: Pick<IPartner, 'id' | 'code'>,
  verificationNote?: string,
): Promise<void> => {
  await allowPartnerDirectory(app);
  const { accessToken: token, companyId } = await registerAt(app, await createCompany(app), [
    CompanyRole.ACCOUNTANT,
  ]);
  const created = await app.api.post('/partner-merge-suggestions', {
    token,
    companyId,
    body: { firstPartnerId: merged.id, secondPartnerId: kept.id },
  });
  const { suggestion } = createPartnerMergeSuggestionResultSchema.parse(created.data);
  const reply = await app.api.post(`/partner-merge-suggestions/${suggestion.id}/confirm`, {
    token,
    companyId,
    body: { keepPartnerId: kept.id, typedCode: merged.code, verificationNote },
  });
  if (reply.status !== 200) {
    throw new Error(`confirm answered ${reply.status}: ${JSON.stringify(reply.body)}`);
  }
};
