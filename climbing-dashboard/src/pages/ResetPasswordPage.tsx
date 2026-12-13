import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { errorMessage } from '../api/api';
import { AuthShell } from '../features/auth/AuthShell';
import { useAuth } from '../features/auth/useAuth';

const PASSWORD_MIN_LENGTH = 8;

export const ResetPasswordPage = () => {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const { resetPassword } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (password !== confirm) {
      setError('Пароли не совпадают.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const user = await resetPassword(token, password);
      navigate(user.profileType ? '/dashboard' : '/choose-role', { replace: true });
    } catch (submitError) {
      setError(errorMessage(submitError, 'Не удалось сменить пароль.'));
      setSubmitting(false);
    }
  };

  return (
    <AuthShell kicker="СБРОС ПАРОЛЯ" title="Придумай новый пароль.">
      <p className="panel-description">После смены пароля все другие устройства выйдут из аккаунта.</p>
      <form className="email-form" onSubmit={submit}>
        <label>
          <span>Новый пароль</span>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password" minLength={PASSWORD_MIN_LENGTH} maxLength={128} required />
          <small>Не короче {PASSWORD_MIN_LENGTH} символов.</small>
        </label>
        <label>
          <span>Ещё раз</span>
          <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)}
            autoComplete="new-password" maxLength={128} required />
        </label>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button type="submit" className="telegram-button" disabled={submitting || !token}>
          <span>{submitting ? 'Секунду…' : 'Сохранить и войти'}</span>
        </button>
        <Link className="email-form-switch" to="/login">Вернуться ко входу</Link>
      </form>
    </AuthShell>
  );
};
