import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import App from './App';
import './index.css';

const root = document.getElementById('root')!;
const pathname = window.location.pathname;
const hash = window.location.hash;
const app = (
  <StrictMode>
    <App initialPath={pathname} initialHash={hash} />
  </StrictMode>
);

if (root.hasChildNodes() && !hash) {
  hydrateRoot(root, app);
} else {
  createRoot(root).render(app);
}
