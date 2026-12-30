import { Link } from 'react-router';

import { usePartnerImportPath } from '../use-partner-import-tab';
import { PartnerImportLabel } from './partner-import-label';

import type { ReactNode } from 'react';

interface IPartnerImportLinkProps {
  className?: string;
  /** What the link reads: "Nhập từ Excel", with the rows that wait, unless given. */
  children?: ReactNode;
}

/**
 * The way to the import page, for a user who may create partners: "Nhập từ Excel" in the title row
 * of the partner list, and the entry of the "Danh mục" page. Both open the same tab (UC 4.6).
 */
export const PartnerImportLink = ({
  className,
  children = <PartnerImportLabel />,
}: IPartnerImportLinkProps) => (
  <Link className={className} to={usePartnerImportPath()}>
    {children}
  </Link>
);
