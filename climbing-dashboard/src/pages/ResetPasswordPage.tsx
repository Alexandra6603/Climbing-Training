import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { errorMessage } from '../api/api';
import { AuthShell } from '../features/auth/AuthShell';
import { useAuth } from '../features/auth/useAuth';
import { useT } from '../i18n/useI18n';

const PASSWORD_MIN_LENGTH = 8;

export const ResetPasswordPage = () => {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const { resetPassword } = useAuth();
  const t = useT().resetPassword;
  const tAuth = useT().emailAuth;
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (password !== confirm) {
      setError(t.mismatch);
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const user = await resetPassword(token, password);
      navigate(user.profileType ? '/dashboard' : '/choose-role', { replace: true });
    } catch (submitError) {
      setError(errorMessage(submitError, t.failed));
      setSubmitting(false);
    }
  };

  return (
    <AuthShell kicker={t.kicker} title={t.title}>
      <p className="panel-description">{t.description}</p>
      <form className="email-form" onSubmit={submit}>
        <label>
          <span>{t.newPassword}</span>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password" minLength={PASSWORD_MIN_LENGTH} maxLength={128} required />
          <small>{tAuth.passwordMin(PASSWORD_MIN_LENGTH)}</small>
        </label>
        <label>
          <span>{t.again}</span>
          <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)}
            autoComplete="new-password" maxLength={128} required />
        </label>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button type="submit" className="telegram-button" disabled={submitting || !token}>
          <span>{submitting ? tAuth.wait : t.submit}</span>
        </button>
        <Link className="email-form-switch" to="/login">{t.backToLogin}</Link>
      </form>
    </AuthShell>
  );
};
