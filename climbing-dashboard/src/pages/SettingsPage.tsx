import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { ArrowUpRight, BarChart3, CheckCircle2, ChevronRight, KeyRound, Mail, Send, UserRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api, errorMessage } from '../api/api';
import { useAuth } from '../features/auth/useAuth';
import { telegramLinkUrl } from '../shared/telegram/links';

type Identity =
  | { provider: 'telegram' }
  | { provider: 'password'; email: string; verified: boolean };

const PASSWORD_MIN_LENGTH = 8;

/** Настройки. Раздел «Профиль и вход»: способы входа, добавление почты, привязка Telegram, смена пароля. */
export const SettingsPage = () => {
  const { user } = useAuth();
  const [identities, setIdentities] = useState<Identity[] | null>(null);
  const [loadError, setLoadError] = useState('');

  const load = useCallback(() => api.get<{ identities: Identity[] }>('/auth/identities')
    .then(({ data }) => setIdentities(data.identities))
    .catch((error) => setLoadError(errorMessage(error, 'Не удалось загрузить способы входа.'))), []);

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
      <p className="timer-eyebrow">НАСТРОЙКИ</p>
      <h1 className="timer-form-title">Настройки</h1>

      <h2 className="settings-section-title">Профиль и вход</h2>
      <div className="wk-card">
        <span className="wk-card-icon"><UserRound size={16} /></span>
        <span className="wk-card-body">
          <strong>{user?.firstName}{user?.lastName ? ` ${user.lastName}` : ''}</strong>
          <small>{user?.username ? `@${user.username}` : 'Имя в приложении'}</small>
        </span>
      </div>

      <h3 className="profile-section-title">Способы входа</h3>
      {loadError && <p className="timer-form-error" role="alert">{loadError}</p>}
      {!identities && !loadError && <p className="profile-muted">Загружаем…</p>}

      {identities && (
        <div className="profile-methods">
          {telegram ? (
            <div className="wk-card">
              <span className="wk-card-icon"><Send size={16} /></span>
              <span className="wk-card-body">
                <strong>Telegram</strong>
                <small>Подключён — вход в мини-приложении в один тап.</small>
              </span>
              <CheckCircle2 size={18} className="profile-ok" aria-label="Подключён" />
            </div>
          ) : <ConnectTelegram />}

          {email ? <EmailCard email={email.email} verified={email.verified} /> : <AddEmail onAdded={setIdentities} />}
        </div>
      )}

      {email && <ChangePassword />}

      {user?.isAdmin && (
        <>
          <h2 className="settings-section-title an-settings-title">Администратор</h2>
          <Link to="/settings/analytics" className="wk-card wk-card-link">
            <span className="wk-card-icon"><BarChart3 size={16} /></span>
            <span className="wk-card-body">
              <strong>Аналитика</strong>
              <small>Заходы, экраны, пользователи и проверка почты. Видно только тебе.</small>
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

  const resend = async () => {
    setState({ sending: true });
    try {
      await api.post('/auth/verify-email/resend');
      setState({ message: 'Письмо отправлено. Проверь и папку «Спам».' });
    } catch (error) {
      setState({ error: errorMessage(error, 'Не удалось отправить письмо.') });
    }
  };

  return (
    <div className="profile-card-wrap">
      <div className="wk-card">
        <span className="wk-card-icon"><Mail size={16} /></span>
        <span className="wk-card-body">
          <strong>{email}</strong>
          <small>{verified ? 'Почта подтверждена.' : 'Почта не подтверждена — без этого не получится восстановить пароль.'}</small>
        </span>
        {verified
          ? <CheckCircle2 size={18} className="profile-ok" aria-label="Подтверждена" />
          : <button type="button" className="profile-link-button" onClick={resend} disabled={state.sending}>
              {state.sending ? 'Отправляем…' : 'Прислать письмо'}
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
          <strong>Добавить почту и пароль</strong>
          <small>Чтобы входить с компьютера в этот же аккаунт.</small>
        </span>
      </button>
    );
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (password !== confirm) return setError('Пароли не совпадают.');
    setSaving(true);
    setError('');
    try {
      const { data } = await api.post<{ identities: Identity[] }>('/auth/identities/password', { email, password });
      onAdded(data.identities);
    } catch (submitError) {
      setError(errorMessage(submitError, 'Не удалось добавить почту.'));
      setSaving(false);
    }
  };

  return (
    <form className="timer-form profile-form" onSubmit={submit}>
      <Field label="Почта">
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required autoFocus />
      </Field>
      <Field label="Пароль" hint={`Не короче ${PASSWORD_MIN_LENGTH} символов.`}>
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
          autoComplete="new-password" minLength={PASSWORD_MIN_LENGTH} maxLength={128} required />
      </Field>
      <Field label="Пароль ещё раз">
        <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" maxLength={128} required />
      </Field>
      {error && <p className="timer-form-error" role="alert">{error}</p>}
      <p className="profile-muted">Пришлём письмо, чтобы подтвердить почту.</p>
      <div className="timer-form-actions">
        <button type="button" className="timer-reset" onClick={() => setOpen(false)}>Отмена</button>
        <button type="submit" className="timer-primary" disabled={saving}>{saving ? 'Сохраняем…' : 'Добавить почту'}</button>
      </div>
    </form>
  );
};

const ChangePassword = () => {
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
    if (next !== confirm) return setError('Новые пароли не совпадают.');
    setSaving(true);
    setError('');
    try {
      await api.post('/auth/password/change', { currentPassword: current, newPassword: next });
      reset();
      setOpen(false);
      setDone(true);
    } catch (submitError) {
      setError(errorMessage(submitError, 'Не удалось сменить пароль.'));
      setSaving(false);
    }
  };

  return (
    <>
      <h3 className="profile-section-title">Пароль</h3>
      {done && <p className="profile-note" role="status">Пароль изменён. Остальные устройства вышли из аккаунта.</p>}
      {!open ? (
        <button type="button" className="wk-card profile-add" onClick={() => { setOpen(true); setDone(false); }}>
          <span className="wk-card-icon"><KeyRound size={16} /></span>
          <span className="wk-card-body"><strong>Сменить пароль</strong><small>Понадобится текущий пароль.</small></span>
        </button>
      ) : (
        <form className="timer-form profile-form" onSubmit={submit}>
          <Field label="Текущий пароль">
            <input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" maxLength={128} required autoFocus />
          </Field>
          <Field label="Новый пароль" hint={`Не короче ${PASSWORD_MIN_LENGTH} символов.`}>
            <input type="password" value={next} onChange={(e) => setNext(e.target.value)}
              autoComplete="new-password" minLength={PASSWORD_MIN_LENGTH} maxLength={128} required />
          </Field>
          <Field label="Новый пароль ещё раз">
            <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" maxLength={128} required />
          </Field>
          {error && <p className="timer-form-error" role="alert">{error}</p>}
          <div className="timer-form-actions">
            <button type="button" className="timer-reset" onClick={() => { reset(); setOpen(false); }}>Отмена</button>
            <button type="submit" className="timer-primary" disabled={saving}>{saving ? 'Сохраняем…' : 'Сменить пароль'}</button>
          </div>
        </form>
      )}
    </>
  );
};

const ConnectTelegram = () => {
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
      setError(errorMessage(linkError, 'Не удалось создать ссылку.'));
    } finally {
      setLoading(false);
    }
  };

  const expiresAt = link?.expiresAt.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });

  return (
    <div className="profile-card-wrap">
      {!link ? (
        <button type="button" className="wk-card profile-add" onClick={createLink} disabled={loading}>
          <span className="wk-card-icon"><Send size={16} /></span>
          <span className="wk-card-body">
            <strong>{loading ? 'Создаём ссылку…' : 'Подключить Telegram'}</strong>
            <small>Чтобы открывать Crux в Telegram в этот же аккаунт.</small>
          </span>
        </button>
      ) : (
        <a className="wk-card wk-card-link" href={link.url} target="_blank" rel="noreferrer">
          <span className="wk-card-icon"><Send size={16} /></span>
          <span className="wk-card-body">
            <strong>Открыть Telegram и подключить</strong>
            <small>Ссылка одноразовая и действует до {expiresAt}. Открой её на устройстве со своим Telegram.</small>
          </span>
          <ArrowUpRight size={18} className="wk-card-arrow" />
        </a>
      )}
      {error && <p className="timer-form-error" role="alert">{error}</p>}
    </div>
  );
};
