import { StrictMode } from 'react';

import '@fontsource-variable/inter';
import '@fontsource-variable/roboto-mono';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router';

import { AppProviders } from '@/providers';
import '@mindra-ui/styles/index.css';

import { routes } from './router';

const container = document.getElementById('root');
if (!container) throw new Error('Missing #root element');

const router = createBrowserRouter(routes);

createRoot(container).render(
  <StrictMode>
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>
  </StrictMode>,
);
