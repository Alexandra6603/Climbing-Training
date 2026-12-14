import React from 'react'
import ReactDOM from "react-dom/client";
import { BrowserRouter } from 'react-router-dom';
import './index.css'
import App from './App.tsx'
import { I18nProvider } from './i18n/I18nProvider'
import { setupKeyboardDismiss, setupTelegramWebApp } from './shared/telegram/setup'
import { setupTheme } from './theme/theme'

setupTelegramWebApp();
setupTheme();
setupKeyboardDismiss();

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <I18nProvider>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </I18nProvider>
  </React.StrictMode>
);
