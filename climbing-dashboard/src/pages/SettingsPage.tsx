import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { ArrowUpRight, BarChart3, CheckCircle2, ChevronRight, KeyRound, Mail, Send, UserRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api, errorMessage } from '../api/api';
import { useAuth } from '../features/auth/useAuth';
import { telegramLinkUrl } from '../shared/telegram/links';
import { useI18n, useT } from '../i18n/useI18n';
import { LanguageToggle } from '../i18n/LanguageToggle';
import { ThemeToggle } from '../theme/ThemeToggle';
import type { Language } from '../i18n/language';

type Identity =
  | { provider: 'telegram' }
  | { provider: 'password'; email: string; verified: boolean };

const PASSWORD_MIN_LENGTH = 8;

/** Настройки. Раздел «Профиль и вход»: способы входа, добавление почты, привязка Telegram, смена пароля. */
export const SettingsPage = () => {
  const { user } = useAuth();
  const t = useT().settings;
  const tc = useT().common;
  const [identities, setIdentities] = useState<Identity[] | null>(null);
  const [loadError, setLoadError] = useState('');

  const load = useCallback(() => api.get<{ identities: Identity[] }>('/auth/identities')
    .then(({ data }) => setIdentities(data.identities))
    .catch((error) => setLoadError(errorMessage(error, t.loadFailed))), [t]);

  useEffect(() => { void load(); }, [load]);

  // Telegram подключают в другом приложении — обновляем список, когда пользователь вернулся на вкладку.
  useEffect(() => {
    const onVisible = () => { if (document.visibilityState === 'visible') void load(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [load]);

  const telegram = identities?.some((identity) => identity.provider === 'telegram');
  const email = identities?.find((identity) => identity.provider === 'password');

  return (
    <section className="timer-form-page profile-page">
      <p className="timer-eyebrow">{t.eyebrow}</p>
      <h1 className="timer-form-title">{t.title}</h1>

      <LanguageSection />
      <ThemeSection />

      <h2 className="settings-section-title an-settings-title">{t.profileAndLogin}</h2>
      <div className="wk-card">
        <span className="wk-card-icon"><UserRound size={16} /></span>
        <span className="wk-card-body">
          <strong>{user?.firstName}{user?.lastName ? ` ${user.lastName}` : ''}</strong>
          <small>{user?.username ? `@${user.username}` : t.appName}</small>
        </span>
      </div>

      <h3 className="profile-section-title">{t.loginMethods}</h3>
      {loadError && <p className="timer-form-error" role="alert">{loadError}</p>}
      {!identities && !loadError && <p className="profile-muted">{tc.loading}</p>}

      {identities && (
        <div className="profile-methods">
          {telegram ? (
            <div className="wk-card">
              <span className="wk-card-icon"><Send size={16} /></span>
              <span className="wk-card-body">
                <strong>Telegram</strong>
                <small>{t.telegramConnected}</small>
              </span>
              <CheckCircle2 size={18} className="profile-ok" aria-label={t.connected} />
            </div>
          ) : <ConnectTelegram />}

          {email ? <EmailCard email={email.email} verified={email.verified} /> : <AddEmail onAdded={setIdentities} />}
        </div>
      )}

      {email && <ChangePassword />}

      {user?.isAdmin && (
        <>
          <h2 className="settings-section-title an-settings-title">{t.admin}</h2>
          <Link to="/settings/analytics" className="wk-card wk-card-link">
            <span className="wk-card-icon"><BarChart3 size={16} /></span>
            <span className="wk-card-body">
              <strong>{t.analytics}</strong>
              <small>{t.analyticsHint}</small>
            </span>
            <ChevronRight size={18} className="wk-card-arrow" />
          </Link>
        </>
      )}
    </section>
  );
};

const EmailCard = ({ email, verified }: { email: string; verified: boolean }) => {
  const [state, setState] = useState<{ sending?: boolean; message?: string; error?: string }>({});
  const t = useT().settings;

  const resend = async () => {
    setState({ sending: true });
    try {
      await api.post('/auth/verify-email/resend');
      setState({ message: t.mailSent });
    } catch (error) {
      setState({ error: errorMessage(error, t.mailFailed) });
    }
  };

  return (
    <div className="profile-card-wrap">
      <div className="wk-card">
        <span className="wk-card-icon"><Mail size={16} /></span>
        <span className="wk-card-body">
          <strong>{email}</strong>
          <small>{verified ? t.emailVerified : t.emailNotVerified}</small>
        </span>
        {verified
          ? <CheckCircle2 size={18} className="profile-ok" aria-label={t.verified} />
          : <button type="button" className="profile-link-button" onClick={resend} disabled={state.sending}>
              {state.sending ? t.sending : t.sendMail}
            </button>}
      </div>
      {state.message && <p className="profile-note" role="status">{state.message}</p>}
      {state.error && <p className="timer-form-error" role="alert">{state.error}</p>}
    </div>
  );
};

const Field = ({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) => (
  <label className="timer-field">
    <span>{label}</span>
    {children}
    {hint && <small className="profile-muted">{hint}</small>}
  </label>
);

const AddEmail = ({ onAdded }: { onAdded: (identities: Identity[]) => void }) => {
  const t = useT().settings;
  const tc = useT().common;
  const tAuth = useT().emailAuth;
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  if (!open) {
    return (
      <button type="button" className="wk-card profile-add" onClick={() => setOpen(true)}>
        <span className="wk-card-icon"><Mail size={16} /></span>
        <span className="wk-card-body">
          <strong>{t.addEmail}</strong>
          <small>{t.addEmailHint}</small>
        </span>
      </button>
    );
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (password !== confirm) return setError(t.passwordsMismatch);
    setSaving(true);
    setError('');
    try {
      const { data } = await api.post<{ identities: Identity[] }>('/auth/identities/password', { email, password });
      onAdded(data.identities);
    } catch (submitError) {
      setError(errorMessage(submitError, t.addEmailFailed));
      setSaving(false);
    }
  };

  return (
    <form className="timer-form profile-form" onSubmit={submit}>
      <Field label={t.email}>
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required autoFocus />
      </Field>
      <Field label={t.password} hint={tAuth.passwordMin(PASSWORD_MIN_LENGTH)}>
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
          autoComplete="new-password" minLength={PASSWORD_MIN_LENGTH} maxLength={128} required />
      </Field>
      <Field label={t.passwordAgain}>
        <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" maxLength={128} required />
      </Field>
      {error && <p className="timer-form-error" role="alert">{error}</p>}
      <p className="profile-muted">{t.verifyNote}</p>
      <div className="timer-form-actions">
        <button type="button" className="timer-reset" onClick={() => setOpen(false)}>{tc.cancel}</button>
        <button type="submit" className="timer-primary" disabled={saving}>{saving ? tc.saving : t.addEmailSubmit}</button>
      </div>
    </form>
  );
};

const ChangePassword = () => {
  const t = useT().settings;
  const tc = useT().common;
  const tAuth = useT().emailAuth;
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [saving, setSaving] = useState(false);

  const reset = () => { setCurrent(''); setNext(''); setConfirm(''); setError(''); setSaving(false); };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (next !== confirm) return setError(t.newPasswordsMismatch);
    setSaving(true);
    setError('');
    try {
      await api.post('/auth/password/change', { currentPassword: current, newPassword: next });
      reset();
      setOpen(false);
      setDone(true);
    } catch (submitError) {
      setError(errorMessage(submitError, t.changePasswordFailed));
      setSaving(false);
    }
  };

  return (
    <>
      <h3 className="profile-section-title">{t.passwordSection}</h3>
      {done && <p className="profile-note" role="status">{t.passwordChanged}</p>}
      {!open ? (
        <button type="button" className="wk-card profile-add" onClick={() => { setOpen(true); setDone(false); }}>
          <span className="wk-card-icon"><KeyRound size={16} /></span>
          <span className="wk-card-body"><strong>{t.changePassword}</strong><small>{t.changePasswordHint}</small></span>
        </button>
      ) : (
        <form className="timer-form profile-form" onSubmit={submit}>
          <Field label={t.currentPassword}>
            <input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" maxLength={128} required autoFocus />
          </Field>
          <Field label={t.newPassword} hint={tAuth.passwordMin(PASSWORD_MIN_LENGTH)}>
            <input type="password" value={next} onChange={(e) => setNext(e.target.value)}
              autoComplete="new-password" minLength={PASSWORD_MIN_LENGTH} maxLength={128} required />
          </Field>
          <Field label={t.newPasswordAgain}>
            <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" maxLength={128} required />
          </Field>
          {error && <p className="timer-form-error" role="alert">{error}</p>}
          <div className="timer-form-actions">
            <button type="button" className="timer-reset" onClick={() => { reset(); setOpen(false); }}>{tc.cancel}</button>
            <button type="submit" className="timer-primary" disabled={saving}>{saving ? tc.saving : t.changePassword}</button>
          </div>
        </form>
      )}
    </>
  );
};

const ConnectTelegram = () => {
  const { t: dict, locale } = useI18n();
  const t = dict.settings;
  const [link, setLink] = useState<{ url: string; expiresAt: Date } | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const createLink = async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.post<{ code: string; expiresAt: string }>('/auth/telegram/link-code');
      setLink({ url: telegramLinkUrl(data.code), expiresAt: new Date(data.expiresAt) });
    } catch (linkError) {
      setError(errorMessage(linkError, t.linkFailed));
    } finally {
      setLoading(false);
    }
  };

  const expiresAt = link?.expiresAt.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });

  return (
    <div className="profile-card-wrap">
      {!link ? (
        <button type="button" className="wk-card profile-add" onClick={createLink} disabled={loading}>
          <span className="wk-card-icon"><Send size={16} /></span>
          <span className="wk-card-body">
            <strong>{loading ? t.creatingLink : t.connectTelegram}</strong>
            <small>{t.connectTelegramHint}</small>
          </span>
        </button>
      ) : (
        <a className="wk-card wk-card-link" href={link.url} target="_blank" rel="noreferrer">
          <span className="wk-card-icon"><Send size={16} /></span>
          <span className="wk-card-body">
            <strong>{t.openTelegram}</strong>
            <small>{t.linkExpires(expiresAt ?? '')}</small>
          </span>
          <ArrowUpRight size={18} className="wk-card-arrow" />
        </a>
      )}
      {error && <p className="timer-form-error" role="alert">{error}</p>}
    </div>
  );
};

/** Язык интерфейса и писем. Сначала сохраняем в профиле, потом переключаем — иначе при следующем входе вернётся старый. */
const LanguageSection = () => {
  const { t, setLanguage } = useI18n();
  const { saveLanguage } = useAuth();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const change = async (language: Language) => {
    setSaving(true);
    setError('');
    try {
      await saveLanguage(language);
      setLanguage(language);
    } catch (saveError) {
      setError(errorMessage(saveError, t.language.saveError));
      setSaving(false);
    }
  };

  return (
    <>
      <h2 className="settings-section-title">{t.language.title}</h2>
      <div className="settings-language">
        <LanguageToggle onChange={change} disabled={saving} />
        <small className="profile-muted">{t.language.hint}</small>
      </div>
      {error && <p className="timer-form-error" role="alert">{error}</p>}
    </>
  );
};

/** Тема — настройка устройства, в профиль не сохраняем. */
const ThemeSection = () => {
  const t = useT();
  return (
    <>
      <h2 className="settings-section-title an-settings-title">{t.theme.title}</h2>
      <div className="settings-language">
        <ThemeToggle />
        <small className="profile-muted">{t.theme.hint}</small>
      </div>
    </>
  );
};
