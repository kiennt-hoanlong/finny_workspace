import { useEffect } from 'react';

import { useTranslation } from 'react-i18next';

import { Button, GridIcon, ListIcon } from '@mindra-ui';

import { useProductUiStore } from '../store';

export const ViewModeToggle = () => {
  const { t } = useTranslation(['product']);
  const viewMode = useProductUiStore((state) => state.viewMode);
  const setViewMode = useProductUiStore((state) => state.setViewMode);

  useEffect(() => {
    void useProductUiStore.persist.rehydrate();
  }, []);

  const isGrid = viewMode === 'grid';

  return (
    <Button onClick={() => setViewMode(isGrid ? 'list' : 'grid')} size="sm" variant="outline">
      {isGrid ? <ListIcon /> : <GridIcon />}
      {isGrid ? t('list.viewList') : t('list.viewGrid')}
    </Button>
  );
};
