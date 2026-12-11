import {
  ECompanyStatus,
  EPartnerCodeChangeDecision,
  EPartnerCodeChangeStatus,
  ICodedRef,
  IPartnerCodeChange,
  IPartnerCodeChangeCompany,
  IPartnerCodeChangeStep,
  IPartnerCodeChangeViewer,
} from '@finny/shared';
import { Prisma } from '@prisma/client';
import {
  ICodeChangeFacts,
  ICodeChangeStepState,
  isCodeChangeStepRole,
} from './partner-code-change.rules';

/** The views below before they are written as JSON, where the dates become strings. */
export interface IPartnerCodeChangeStepView extends Omit<IPartnerCodeChangeStep, 'decidedAt'> {
  decidedAt: Date | null;
}

export interface IPartnerCodeChangeView extends Omit<
  IPartnerCodeChange,
  'submittedAt' | 'closedAt' | 'steps'
> {
  submittedAt: Date;
  closedAt: Date | null;
  steps: IPartnerCodeChangeStepView[];
}

const CODED_REF_SELECT = { id: true, code: true, name: true } as const;
const USER_REF_SELECT = { id: true, name: true } as const;

export const CODE_CHANGE_SELECT = {
  id: true,
  partner: { select: { ...CODED_REF_SELECT, deletedAt: true } },
  oldCode: true,
  newCode: true,
  reason: true,
  status: true,
  approverCompanyId: true,
  approverCompany: { select: { ...CODED_REF_SELECT, status: true } },
  submittedById: true,
  submittedBy: { select: USER_REF_SELECT },
  submitterRoles: true,
  submittedAt: true,
  closedAt: true,
  mergedInto: { select: CODED_REF_SELECT },
  misaCompanyIds: true,
  chiefAccountantPassedAt: true,
  approvals: {
    select: {
      approverRole: true,
      decision: true,
      rejectReason: true,
      companyId: true,
      decidedById: true,
      decidedBy: { select: USER_REF_SELECT },
      decidedAt: true,
    },
  },
} as const satisfies Prisma.PartnerCodeChangeSelect;

export type TCodeChangeRow = Prisma.PartnerCodeChangeGetPayload<{
  select: typeof CODE_CHANGE_SELECT;
}>;

type TCodeChangeApprovalRow = TCodeChangeRow['approvals'][number];

/** A company, as a request names it. */
export interface ICodeChangeCompany extends ICodedRef {
  status: ECompanyStatus;
}

export const toCompanyView = ({
  id,
  code,
  name,
  status,
}: ICodeChangeCompany): IPartnerCodeChangeCompany => ({
  id,
  code,
  name,
  isActive: status === ECompanyStatus.Active,
});

export const toCodeChangeFacts = (row: TCodeChangeRow): ICodeChangeFacts => ({
  isPending: row.status === EPartnerCodeChangeStatus.Pending,
  companyId: row.approverCompanyId,
  submittedById: row.submittedById,
  submitterRoles: row.submitterRoles,
  // A CHECK constraint keeps the decisions to the roles of the steps.
  decisions: row.approvals.flatMap(({ approverRole, decision, companyId, decidedById }) =>
    isCodeChangeStepRole(approverRole)
      ? [
          {
            role: approverRole,
            isApproved: decision === EPartnerCodeChangeDecision.Approved,
            companyId,
            decidedById,
          },
        ]
      : [],
  ),
  isChiefAccountantPassedOn: row.chiefAccountantPassedAt !== null,
});

/** The company of an id a request names: a step's, a decision's, one for MISA. */
export type TCompanyRefOf = (companyId: string) => ICodedRef;

const toStepView = (
  step: ICodeChangeStepState,
  approval: TCodeChangeApprovalRow | undefined,
  companyOf: TCompanyRefOf,
): IPartnerCodeChangeStepView => {
  const decided = step.decision !== null && approval !== undefined;
  return {
    role: step.role,
    company: companyOf(step.companyId),
    status: step.status,
    skipReason: step.skipReason,
    decidedBy: decided ? approval.decidedBy : null,
    decidedAt: decided ? approval.decidedAt : null,
    rejectReason: decided ? approval.rejectReason : null,
  };
};

export const toCodeChangeView = (
  row: TCodeChangeRow,
  steps: readonly ICodeChangeStepState[],
  viewer: IPartnerCodeChangeViewer,
  companyOf: TCompanyRefOf,
): IPartnerCodeChangeView => ({
  id: row.id,
  partner: { id: row.partner.id, code: row.partner.code, name: row.partner.name },
  oldCode: row.oldCode,
  newCode: row.newCode,
  reason: row.reason,
  status: row.status,
  company: toCompanyView(row.approverCompany),
  submittedBy: row.submittedBy,
  submitterRoles: row.submitterRoles,
  submittedAt: row.submittedAt,
  closedAt: row.closedAt,
  steps: steps.map((step) =>
    toStepView(
      step,
      row.approvals.find(({ approverRole }) => approverRole === step.role),
      companyOf,
    ),
  ),
  mergedInto: row.mergedInto,
  isPartnerDeleted: row.partner.deletedAt !== null,
  misaCompanies: row.misaCompanyIds.map(companyOf),
  viewer,
});
