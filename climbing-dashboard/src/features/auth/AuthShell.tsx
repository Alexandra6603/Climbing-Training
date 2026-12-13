import type { ReactNode } from 'react';
import { Mountain } from 'lucide-react';
import { useT } from '../../i18n/useI18n';
import { LanguageToggle } from '../../i18n/LanguageToggle';

/** Оформление страниц по ссылкам из писем: та же тёмная панель, что на странице входа. */
export const AuthShell = ({ kicker, title, children }: { kicker: string; title: string; children: ReactNode }) => {
  const t = useT();
  return (
  <main className="login-page">
    <div className="login-grain" aria-hidden="true" />
    <header className="login-header">
      <a className="brand" href="/" aria-label={t.common.brandHome}>
        <span className="brand-mark"><Mountain size={19} strokeWidth={2.5} /></span>
        <span>crux<span className="brand-period">.</span></span>
      </a>
      <LanguageToggle compact />
    </header>
    <section className="auth-shell">
      <section className="login-panel" aria-labelledby="auth-shell-title">
        <p className="panel-kicker">{kicker}</p>
        <h2 id="auth-shell-title">{title}</h2>
        {children}
      </section>
    </section>
  </main>
  );
};
