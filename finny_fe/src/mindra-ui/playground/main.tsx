import { StrictMode } from 'react';

import '@fontsource-variable/inter';
import '@fontsource-variable/roboto-mono';
import { createRoot } from 'react-dom/client';

import '../styles/index.css';
import { Playground } from './playground';

const container = document.getElementById('root');
if (!container) throw new Error('Missing #root element');

document.documentElement.dataset.theme ??= 'light';

createRoot(container).render(
  <StrictMode>
    <Playground />
  </StrictMode>,
);
