import React from 'react'
import ReactDOM from "react-dom/client";
import { BrowserRouter } from 'react-router-dom';
import './index.css'
import App from './App.tsx'
import { setupKeyboardDismiss, setupTelegramWebApp } from './shared/telegram/setup'

setupTelegramWebApp();
setupKeyboardDismiss();

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>
);
