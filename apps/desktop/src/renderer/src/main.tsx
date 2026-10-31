import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { bootDesktopIds } from './lib/noteService';
import { applyTheme, readThemePref } from './lib/theme';
import 'highlight.js/styles/github-dark.min.css';
import './styles.css';

applyTheme(readThemePref());

void bootDesktopIds().finally(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});
