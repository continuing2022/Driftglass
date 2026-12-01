import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/figtree/wght.css';
import './index.css';
import './components/overlays.css';
import './components/studioPages.css';
import './components/minimalMotion.css';
import { App } from './App';
import { normalizeStudioLocation } from './lib/studioLocation';

normalizeStudioLocation();
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
