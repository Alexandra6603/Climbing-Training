import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, errorMessage } from '../api/api';
import { AuthShell } from '../features/auth/AuthShell';
import { useAuth } from '../features/auth/useAuth';
import { useT } from '../i18n/useI18n';

export const VerifyEmailPage = () => {
  const [params] = useSearchParams();
  const { user } = useAuth();
  const t = useT().verifyEmail;
  const tAuth = useT().emailAuth;
  const started = useRef(false);
  const [state, setState] = useState<{ status: 'pending' | 'done' | 'error'; message?: string }>({ status: 'pending' });

  useEffect(() => {
    // Ссылка одноразовая: не даём StrictMode отправить её дважды.
    if (started.current) return;
    started.current = true;
    api.post('/auth/verify-email', { token: params.get('token') ?? '' })
      .then(() => setState({ status: 'done' }))
      .catch((error) => setState({ status: 'error', message: errorMessage(error, t.failed) }));
  }, [params, t]);

  return (
    <AuthShell kicker={t.kicker} title={t[state.status]}>
      {state.status === 'pending' && <p className="panel-description" role="status">{tAuth.wait}</p>}
      {state.status === 'done' && <p className="panel-description">{t.doneText}</p>}
      {state.status === 'error' && <p className="auth-error" role="alert">{state.message}</p>}
      {state.status !== 'pending' && (
        <Link className="telegram-button auth-shell-action" to={user ? '/dashboard' : '/login'}>
          <span>{user ? t.toWorkouts : t.toLogin}</span>
        </Link>
      )}
    </AuthShell>
  );
};
