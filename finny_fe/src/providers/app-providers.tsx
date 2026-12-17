import { useState } from 'react';

import { QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';

import { detectLocale, I18nProvider, LocaleSync } from '@/i18n';
import { makeQueryClient } from '@/lib';
import { ToastProvider } from '@mindra-ui';

import type { ReactNode } from 'react';

export const AppProviders = ({ children }: { children: ReactNode }) => {
  const [queryClient] = useState(makeQueryClient);
  const [locale] = useState(detectLocale);

  return (
    <QueryClientProvider client={queryClient}>
      <I18nProvider locale={locale}>
        <LocaleSync />
        <ToastProvider>{children}</ToastProvider>
      </I18nProvider>
      {import.meta.env.DEV ? <ReactQueryDevtools initialIsOpen={false} /> : null}
    </QueryClientProvider>
  );
};
