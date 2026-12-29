import { Navigate, useParams } from 'react-router';

import { journalEntryPath } from '@/features/journal';

/** The page "Ghi đảo" had before it became a dialog on the page of the entry (FIN-13 UC 4.5). */
export const ReverseJournalEntryPage = () => {
  const { entryId = '' } = useParams();
  return <Navigate replace to={journalEntryPath(entryId)} />;
};
