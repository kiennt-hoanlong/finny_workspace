import { IPartner } from '@finny/shared';
import { CompanyRole } from '@prisma/client';
import { createCompany, createUser, grantRole, signIn } from './actors';
import { ITestApp } from './app';
import { createPartnerMergeSuggestionResultSchema, loginResultSchema } from './schemas';

/**
 * Merges `merged` into `kept` as UC 4.9 does: a suggestion, confirmed by an accountant of a
 * company made for the purpose. For the suites about what a merge leaves behind.
 */
export const mergeThroughSuggestion = async (
  app: ITestApp,
  kept: IPartner,
  merged: IPartner,
): Promise<void> => {
  const company = await createCompany(app);
  const user = await createUser(app, { defaultCompanyId: company.id });
  await grantRole(app, user.id, company.id, CompanyRole.ACCOUNTANT);
  const { accessToken: token } = loginResultSchema.parse((await signIn(app, user.email)).data);
  const created = await app.api.post('/partner-merge-suggestions', {
    token,
    body: { firstPartnerId: merged.id, secondPartnerId: kept.id },
  });
  const { suggestion } = createPartnerMergeSuggestionResultSchema.parse(created.data);
  const reply = await app.api.post(`/partner-merge-suggestions/${suggestion.id}/confirm`, {
    token,
    body: { keepPartnerId: kept.id, typedCode: merged.code },
  });
  if (reply.status !== 200) {
    throw new Error(`confirm answered ${reply.status}: ${JSON.stringify(reply.body)}`);
  }
};
