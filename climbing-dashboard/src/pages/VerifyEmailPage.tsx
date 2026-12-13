import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, errorMessage } from '../api/api';
import { AuthShell } from '../features/auth/AuthShell';
import { useAuth } from '../features/auth/useAuth';

export const VerifyEmailPage = () => {
  const [params] = useSearchParams();
  const { user } = useAuth();
  const started = useRef(false);
  const [state, setState] = useState<{ status: 'pending' | 'done' | 'error'; message?: string }>({ status: 'pending' });

  useEffect(() => {
    // Ссылка одноразовая: не даём StrictMode отправить её дважды.
    if (started.current) return;
    started.current = true;
    api.post('/auth/verify-email', { token: params.get('token') ?? '' })
      .then(() => setState({ status: 'done' }))
      .catch((error) => setState({ status: 'error', message: errorMessage(error, 'Не удалось подтвердить почту.') }));
  }, [params]);

  return (
    <AuthShell kicker="ПОДТВЕРЖДЕНИЕ ПОЧТЫ" title={{ pending: 'Проверяем ссылку…', done: 'Почта подтверждена.', error: 'Ссылка не сработала.' }[state.status]}>
      {state.status === 'pending' && <p className="panel-description" role="status">Секунду…</p>}
      {state.status === 'done' && <p className="panel-description">Спасибо! Теперь, если забудешь пароль, сможешь восстановить доступ.</p>}
      {state.status === 'error' && <p className="auth-error" role="alert">{state.message}</p>}
      {state.status !== 'pending' && (
        <Link className="telegram-button auth-shell-action" to={user ? '/dashboard' : '/login'}>
          <span>{user ? 'К тренировкам' : 'Ко входу'}</span>
        </Link>
      )}
    </AuthShell>
  );
};
