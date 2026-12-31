import type { ECompanyStatus, ICreateCompanyInput, IUpdateCompanyInput } from '@finny/shared';
import type { ReactNode } from 'react';

export interface IUpdateCompanyVariables {
  id: string;
  input: IUpdateCompanyInput;
  /** The new evidence file chosen, sent only with the mark "Được kiêm nhiệm". */
  evidenceFile: File | null;
}

export interface ICreateCompanyVariables {
  input: ICreateCompanyInput;
  evidenceFile: File | null;
}

export interface IAddEvidenceVariables {
  companyId: string;
  evidenceFile: File;
}

/** The filters of the list (FIN-01 Bảng 3.8). */
export interface ICompanyListFilter {
  /** Part of a code, a name or a tax code; empty: no search. */
  q: string;
  /** `null`: every status. */
  status: ECompanyStatus | null;
  /** Only the companies labelled "Thiếu tệp". */
  evidenceMissing: boolean;
}

export interface ICompanyListErrorProps {
  onRetry: () => void;
  /** Lets the user quote the failed request in a report. */
  requestId?: string;
}

/** A feature may not import the app's common components, so the page hands them in. */
export interface ICompanyListProps {
  /** Shown while the list loads. */
  loading: ReactNode;
  /** Shown in place of the list when it cannot be loaded. */
  renderError: (props: ICompanyListErrorProps) => ReactNode;
  /** Opens "Thêm pháp nhân"; given when the viewer may add one. */
  onCreate?: () => void;
}
