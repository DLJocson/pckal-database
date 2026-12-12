/*
    File: frontend/src/main.tsx
    Target Object(s): React root mount, router/provider bootstrap
    Description: Application entry point. Creates the React root, wraps the app in the router and any global providers, and imports the global stylesheet.
    Prerequisites: frontend/index.html, frontend/src/App.tsx, frontend/src/theme/tokens.css
*/

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { AuthProvider } from './context/AuthContext';
import { DebugProvider } from './context/DebugContext';
import { ThemeProvider } from './context/ThemeContext';
import './theme/tokens.css';
import './theme/global.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <AuthProvider>
        <DebugProvider>
          <App />
        </DebugProvider>
      </AuthProvider>
    </ThemeProvider>
  </StrictMode>,
);
