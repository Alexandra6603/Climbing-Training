import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowDownRight, ArrowUpRight, Check, Mountain, Send } from "lucide-react";
import { useAuth } from "../features/auth/useAuth";
import { EmailAuthForm } from "../features/auth/EmailAuthForm";
import { clearTelegramLinkCode, peekPendingPath, peekTelegramLinkCode } from "../app/pendingPath";
import { errorMessage } from "../api/api";
import { inviteCodeFromPath, telegramBotUrl, telegramInviteLink } from "../shared/telegram/links";
import { useT } from "../i18n/useI18n";
import { LanguageToggle } from "../i18n/LanguageToggle";

export const LoginPage = () => {
  const { user, isLoading, loginWithTelegram, linkTelegram, loginAsLocalDev } = useAuth();
  const navigate = useNavigate();
  const t = useT().login;
  const tc = useT().common;
  const submitted = useRef(false);
  const [status, setStatus] = useState<'checking' | 'outside' | 'error' | 'link-error'>('checking');
  const [linkError, setLinkError] = useState('');
  // Приглашение, открытое в обычном браузере: можно войти по почте или открыть его в Telegram.
  const inviteCode = inviteCodeFromPath(peekPendingPath());

  useEffect(() => {
    if (isLoading) return;
    if (user) {
      navigate(user.profileType ? '/dashboard' : '/choose-role', { replace: true });
      return;
    }

    // Локально входим dev-аккаунтом автоматически; ?email — посмотреть вход по почте.
    const isLocalDev = import.meta.env.DEV && ['localhost', '127.0.0.1'].includes(window.location.hostname);
    const wantsEmailForm = new URLSearchParams(window.location.search).has('email');
    if (isLocalDev && !wantsEmailForm) {
      if (submitted.current) return;
      submitted.current = true;
      loginAsLocalDev()
        .then(() => navigate('/dashboard', { replace: true }))
        .catch(() => setStatus('error'));
      return;
    }

    const webApp = window.Telegram?.WebApp;
    webApp?.ready();
    webApp?.expand();
    const initData = webApp?.initData;
    if (!initData) {
      setStatus('outside');
      return;
    }
    if (submitted.current) return;
    submitted.current = true;

    const linkCode = peekTelegramLinkCode();
    const login = linkCode ? linkTelegram(initData, linkCode) : loginWithTelegram(initData);
    if (linkCode) clearTelegramLinkCode();

    login
      .then((authenticatedUser) => {
        navigate(authenticatedUser.profileType ? '/dashboard' : '/choose-role', { replace: true });
      })
      .catch((loginError) => {
        if (!linkCode) return setStatus('error');
        setLinkError(errorMessage(loginError, t.linkFailed));
        setStatus('link-error');
      });
  }, [isLoading, user, loginWithTelegram, linkTelegram, loginAsLocalDev, navigate, t]);

  return (
    <main className="login-page">
      <div className="login-grain" aria-hidden="true" />
      <header className="login-header">
        <a className="brand" href="/" aria-label={tc.brandHome}>
          <span className="brand-mark"><Mountain size={19} strokeWidth={2.5} /></span>
          <span>crux<span className="brand-period">.</span></span>
        </a>
        <span className="login-header-end">
          <span className="header-note"><span className="status-dot" /> {t.headerNote}</span>
          <LanguageToggle compact />
        </span>
      </header>

      <section className="login-content">
        <div className="login-copy">
          <div className="eyebrow"><span>01</span><span className="eyebrow-line" /> {t.eyebrow}</div>
          <h1>{t.heroLine1}<br />{t.heroLine2}<br /><span>{t.heroLine3}</span></h1>
          <p className="login-description">{t.description}</p>
          <ul className="login-highlights">
            {t.highlights.map((item) => <li key={item}><Check size={15} strokeWidth={2.5} />{item}</li>)}
          </ul>
          <div className="login-aside"><ArrowDownRight size={18} /><span>{t.asideLine1}<br />{t.asideLine2}</span></div>
        </div>

        <div className="login-panel-wrap">
          <div className="panel-topline"><span>{t.panelTopline}</span><span>{t.panelMethods}</span></div>
          <section className="login-panel" aria-labelledby="login-title">
            <div className="telegram-emblem"><Send size={24} fill="currentColor" /></div>
            <p className="panel-kicker">{t.kicker}</p>
            <h2 id="login-title">{t.titleLine1}<br />{t.titleLine2}</h2>
            <p className="panel-description">{t.panelDescription}</p>

            {status === 'checking' && <p className="telegram-button login-status" role="status">{t.checkingTelegram}</p>}
            {status === 'outside' && inviteCode && (
              <p className="setup-message" role="status">{t.invited}</p>
            )}
            {status === 'outside' && (
              <a className="telegram-button" href={inviteCode ? telegramInviteLink(inviteCode) : telegramBotUrl}>
                <Send size={18} fill="currentColor" /><span>{inviteCode ? t.openInvite : t.openTelegram}</span><ArrowUpRight size={17} className="button-arrow" />
              </a>
            )}
            {status === 'link-error' && (
              <div className="auth-error" role="alert">
                <p>{linkError}</p>
                <button type="button" onClick={() => window.location.reload()}>{t.loginAsUsual}</button>
              </div>
            )}
            {status === 'error' && (
              <div className="auth-error" role="alert">
                <p>{t.checkFailed}</p>
                <button type="button" onClick={() => window.location.reload()}>{tc.retry}</button>
              </div>
            )}

            {(status === 'outside' || status === 'error') && (
              <>
                <div className="panel-divider"><span /> <span>{t.orEmail}</span> <span /></div>
                <EmailAuthForm />
              </>
            )}

            <div className="panel-divider"><span /> <span>{t.secure}</span> <span /></div>
            <p className="privacy-note">{t.privacy}</p>
          </section>
          <div className="panel-foot"><span>01 / 03</span><div className="panel-progress"><i /></div><span>{t.start}</span></div>
        </div>
      </section>

      <footer className="login-footer"><span>© 2026 CRUX TRAINING</span><span>{t.footerTagline} <span className="footer-star">✳</span></span></footer>
    </main>
  );
};
