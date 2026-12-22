import { useState } from 'react';
import { Mountain } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../features/auth/useAuth';
import { peekPendingPath } from '../app/pendingPath';
import { inviteCodeFromPath } from '../shared/telegram/links';
import { useT } from '../i18n/useI18n';
import { LanguageToggle } from '../i18n/LanguageToggle';

export const ChooseRolePage = () => {
  const { user, chooseProfileType } = useAuth();
  const t = useT().chooseRole;
  const tc = useT().common;
  const navigate = useNavigate();
  const [saving, setSaving] = useState<'CLIMBER' | 'TRAINER' | null>(null);
  const [error, setError] = useState('');
  const invited = Boolean(inviteCodeFromPath(peekPendingPath()));

  const choose = async (profileType: 'CLIMBER' | 'TRAINER') => {
    setSaving(profileType);
    setError('');
    try {
      await chooseProfileType(profileType);
      navigate('/dashboard', { replace: true });
    } catch {
      setError(t.saveFailed);
      setSaving(null);
    }
  };

  return (
    <main className="role-page">
      <div className="role-top"><a className="brand" href="/" aria-label="Crux"><span className="brand-mark"><Mountain size={19} strokeWidth={2.5} /></span><span>crux<span className="brand-period">.</span></span></a><LanguageToggle compact /></div>
      <section className="role-content">
        <h1>{t.titleLine1}<br /><span>{t.titleLine2}</span></h1>
        {invited && <p className="setup-message" role="status">{t.invited}</p>}
        <div className="role-options">
          <button className="role-option" type="button" disabled={saving !== null} onClick={() => void choose('CLIMBER')}>
            <span className="role-option-copy"><strong>{t.climber}</strong><small>{t.climberHint}</small></span>
            {saving === 'CLIMBER' && <span className="role-saving">{tc.saving}</span>}
          </button>
          <button className="role-option" type="button" disabled={saving !== null} onClick={() => void choose('TRAINER')}>
            <span className="role-option-copy"><strong>{t.trainer}</strong><small>{t.trainerHint}</small></span>
            {saving === 'TRAINER' && <span className="role-saving">{tc.saving}</span>}
          </button>
        </div>
        {error && <p className="role-error" role="alert">{error}</p>}
        <p className="role-user">{t.signedInAs} <strong>{user?.firstName}{user?.username ? ` (@${user.username})` : ''}</strong></p>
      </section>
    </main>
  );
};
