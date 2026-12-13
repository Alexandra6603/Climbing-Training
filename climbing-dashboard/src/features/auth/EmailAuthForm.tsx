import { useState, type FormEvent } from 'react';
import { ArrowUpRight, Mail } from 'lucide-react';
import { api, errorMessage } from '../../api/api';
import { useAuth } from './useAuth';

const PASSWORD_MIN_LENGTH = 8;

/** Вход и регистрация по почте и паролю. После успеха LoginPage сам уводит на дашборд. */
export const EmailAuthForm = () => {
  const { loginWithPassword, registerWithPassword } = useAuth();
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [resetSent, setResetSent] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const isRegister = mode === 'register';
  const isForgot = mode === 'forgot';

  const switchMode = (next: typeof mode) => {
    setMode(next);
    setError(null);
    setResetSent(false);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (isForgot) {
        await api.post('/auth/password/forgot', { email });
        setResetSent(true);
        setSubmitting(false);
        return;
      }
      if (isRegister) await registerWithPassword({ email, password, firstName });
      else await loginWithPassword(email, password);
    } catch (submitError) {
      setError(errorMessage(submitError, 'Не удалось войти. Попробуй ещё раз.'));
      setSubmitting(false);
    }
  };

  return (
    <form className="email-form" onSubmit={submit}>
      {isRegister && (
        <label>
          <span>Имя</span>
          <input value={firstName} onChange={(e) => setFirstName(e.target.value)} autoComplete="given-name" maxLength={64} required />
        </label>
      )}
      <label>
        <span>Почта</span>
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
      </label>
      {!isForgot && <label>
        <span>Пароль</span>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete={isRegister ? 'new-password' : 'current-password'}
          minLength={isRegister ? PASSWORD_MIN_LENGTH : undefined}
          maxLength={128}
          required
        />
        {isRegister && <small>Не короче {PASSWORD_MIN_LENGTH} символов.</small>}
      </label>}

      {isForgot && !resetSent && <p className="email-form-note">Пришлём ссылку для нового пароля. Она действует 1 час.</p>}
      {resetSent && (
        <p className="setup-message" role="status">Если такая почта зарегистрирована, письмо уже в пути. Проверь и папку «Спам».</p>
      )}

      {error && <p className="auth-error" role="alert">{error}</p>}

      <button type="submit" className="telegram-button" disabled={submitting}>
        <Mail size={18} />
        <span>{submitting ? 'Секунду…' : isForgot ? 'Прислать ссылку' : isRegister ? 'Создать аккаунт' : 'Войти по почте'}</span>
        <ArrowUpRight size={17} className="button-arrow" />
      </button>
      {mode === 'login' && (
        <button type="button" className="email-form-switch" onClick={() => switchMode('forgot')}>Забыли пароль?</button>
      )}
      <button type="button" className="email-form-switch" onClick={() => switchMode(isRegister ? 'login' : isForgot ? 'login' : 'register')}>
        {isRegister || isForgot ? 'Уже есть аккаунт? Войти' : 'Нет аккаунта? Зарегистрироваться'}
      </button>
    </form>
  );
};
