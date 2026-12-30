import { Link } from 'react-router';

import { usePartnerImportPath } from '../use-partner-import-tab';
import { PartnerImportLabel } from './partner-import-label';

interface IPartnerImportLinkProps {
  className?: string;
}

/** "Nhập từ Excel" in the title row of the partner list, for a user who may create partners. */
export const PartnerImportLink = ({ className }: IPartnerImportLinkProps) => (
  <Link className={className} to={usePartnerImportPath()}>
    <PartnerImportLabel />
  </Link>
);
