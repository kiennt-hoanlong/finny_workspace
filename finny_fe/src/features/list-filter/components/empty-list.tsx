import { useTranslation } from 'react-i18next';

import { Button, cn, FileTextIcon } from '@mindra-ui';

import styles from './list-filter.module.css';

interface IEmptyListProps {
  /** A search or a filter is on, or the page asked for is past the last one. */
  isFiltered: boolean;
  /** The name of the button that adds the first row. */
  createLabel: string;
  /** Given when the viewer may add one: a list without data then offers the button. */
  onCreate?: () => void;
}

/**
 * In the place of the rows of an admin list (FIN-01 Bảng 3.8): a search that found nothing, or no
 * data yet, with the button that adds some (Figma 824:15104).
 */
export const EmptyList = ({ isFiltered, createLabel, onCreate }: IEmptyListProps) => {
  const { t } = useTranslation('common');
  if (isFiltered) {
    return <p className={cn(styles.noMatch, 'mindra-text-sm-regular')}>{t('list.noMatch')}</p>;
  }
  return (
    <div className={styles.emptyState}>
      <FileTextIcon size={24} />
      <p className="mindra-text-sm-semibold">{t('list.empty')}</p>
      {onCreate ? <Button onClick={onCreate}>{createLabel}</Button> : null}
    </div>
  );
};
