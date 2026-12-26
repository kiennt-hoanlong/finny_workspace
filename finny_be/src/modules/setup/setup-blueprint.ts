import { ECompanyRole } from '@finny/shared';
import { TSetupData, TPersonKey } from './setup-data.schema';

type TCompanyKey = keyof TSetupData['departmentCodes'];

export interface ICompanyBlueprint {
  key: TCompanyKey;
  code: string;
  name: string;
  parent: TCompanyKey | null;
  ownershipRatio: string | null;
  legalRep: TPersonKey;
}

export interface IDepartmentBlueprint {
  company: TCompanyKey;
  codeKey: string;
  name: string;
  head: TPersonKey | null;
  members: TPersonKey[];
  /** QT-47.2 a, QT-17 h: carries the mark "Là Bộ phận Nhân sự". */
  isHrDepartment?: true;
}

const { Requester, Accountant, ChiefAccountant, Manager, Ceo, CompanyAdmin, Hr } = ECompanyRole;

/** FIN-01 QT-47.1. Both companies allow dual roles and share one chief accountant. */
export const COMPANIES: readonly ICompanyBlueprint[] = [
  {
    key: 'hoanLong',
    code: 'HL',
    name: 'Hoàn Long',
    parent: null,
    ownershipRatio: null,
    legalRep: 'ceoHoanLong',
  },
  {
    key: 'mindra',
    code: 'MDR',
    name: 'Mindra',
    parent: 'hoanLong',
    ownershipRatio: '0.92',
    legalRep: 'directorMindra',
  },
];

export const CHIEF_ACCOUNTANT: TPersonKey = 'chiefAccountant';

/** FIN-01 QT-47.2 and QT-47.3 b to d. Mindra starts without an HR department (QT-17 h). */
export const DEPARTMENTS: readonly IDepartmentBlueprint[] = [
  {
    company: 'hoanLong',
    codeKey: 'board',
    name: 'Ban Tổng giám đốc',
    head: null,
    members: ['ceoHoanLong'],
  },
  {
    company: 'hoanLong',
    codeKey: 'chiefAccountant',
    name: 'Bộ phận Kế toán',
    head: 'chiefAccountant',
    members: ['chiefAccountant'],
  },
  {
    company: 'hoanLong',
    codeKey: 'hr',
    name: 'Bộ phận Nhân sự',
    head: 'hrHead',
    members: ['hrHead'],
    isHrDepartment: true,
  },
  {
    company: 'hoanLong',
    codeKey: 'sales',
    name: 'Bộ phận Kinh doanh',
    head: 'salesHead',
    members: ['salesHead'],
  },
  {
    company: 'mindra',
    codeKey: 'board',
    name: 'Ban Giám đốc',
    head: null,
    members: ['directorMindra'],
  },
  {
    company: 'mindra',
    codeKey: 'strategy',
    name: 'Bộ phận Chiến lược',
    head: 'strategyHead',
    members: ['strategyHead'],
  },
  {
    company: 'mindra',
    codeKey: 'development',
    name: 'Bộ phận Phát triển',
    head: 'administrator',
    members: ['administrator'],
  },
  { company: 'mindra', codeKey: 'qc', name: 'Bộ phận QC', head: 'qcHead', members: ['qcHead'] },
];

/** FIN-01 QT-47.4 a. Nobody holds the cashier role. */
export const ROLES: Readonly<Record<TPersonKey, Record<TCompanyKey, readonly ECompanyRole[]>>> = {
  ceoHoanLong: { hoanLong: [Ceo], mindra: [] },
  directorMindra: { hoanLong: [], mindra: [Ceo] },
  chiefAccountant: {
    hoanLong: [Accountant, ChiefAccountant],
    mindra: [Accountant, ChiefAccountant],
  },
  hrHead: { hoanLong: [Hr, Manager, Requester], mindra: [Hr] },
  salesHead: { hoanLong: [Manager, Requester], mindra: [Requester] },
  administrator: { hoanLong: [CompanyAdmin], mindra: [CompanyAdmin, Manager, Requester] },
  strategyHead: { hoanLong: [], mindra: [Manager, Requester] },
  qcHead: { hoanLong: [], mindra: [Manager, Requester] },
};
