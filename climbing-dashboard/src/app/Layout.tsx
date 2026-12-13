import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useAuth } from '../features/auth/useAuth';
import { DEV_ROLE_KEY } from '../features/auth/AuthContext';
import { Settings, Mountain, Menu, X, LogOut, Repeat } from "lucide-react";
import { useT } from '../i18n/useI18n';

type Props = {
  children: ReactNode;
};

const navItems = [
  { to: '/dashboard', key: 'dashboard' },
  { to: '/workouts', key: 'workouts' },
  { to: '/exercises', key: 'exercises' },
  { to: '/groups', key: 'groups' },
  { to: '/standards', key: 'standards' },
  { to: '/timer', key: 'timer' },
] as const;

const isLocalDev = import.meta.env.DEV && ['localhost', '127.0.0.1'].includes(window.location.hostname);

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `app-nav-link${isActive ? ' is-active' : ''}`;

const mobileLinkClass = ({ isActive }: { isActive: boolean }) =>
  `app-mobile-link${isActive ? ' is-active' : ''}`;

export const Layout = ({ children }: Props) => {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const { user, authMethod, logout } = useAuth();
  const t = useT();
  // В Telegram выход бессмысленен: мини-приложение сразу войдёт снова. Выйти можно только из входа по почте.
  const canLogout = authMethod === 'password';
  const otherDevRole = user?.profileType === 'TRAINER' ? 'CLIMBER' : 'TRAINER';
  // Только локально: выходим и LoginPage сам входит под вторым dev-аккаунтом.
  const switchDevRole = async () => {
    localStorage.setItem(DEV_ROLE_KEY, otherDevRole);
    await logout();
  };

  // Закрытие по Escape
  useEffect(() => {
    if (!menuOpen && !settingsOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        setSettingsOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen, settingsOpen]);

  return (
    <div className="app-shell dark">
      <header className="app-header">
        <div className="app-header-inner">
          <a className="app-brand" href="/dashboard" aria-label={t.nav.home}>
            <span className="app-brand-mark"><Mountain size={18} strokeWidth={2.5} /></span>
            <span>crux<span>.</span></span>
          </a>

          <nav className="app-nav">
            {navItems.map(({ to, key }) => (
              <NavLink key={to} to={to} className={navLinkClass} onClick={() => setSettingsOpen(false)}>
                {t.nav[key]}
              </NavLink>
            ))}
          </nav>

          <button
            onClick={() => setSettingsOpen((prev) => !prev)}
            className="app-settings-button"
            aria-label={t.nav.openSettings}
            aria-expanded={settingsOpen}
          >
            <Settings className="w-5 h-5" />
          </button>

          <button
            onClick={() => setMenuOpen((prev) => !prev)}
            className="app-menu-button"
            aria-label={menuOpen ? t.nav.closeMenu : t.nav.openMenu}
            aria-expanded={menuOpen}
            aria-controls="app-mobile-menu"
          >
            {menuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>

          {settingsOpen && (
            <div className="app-settings-menu">
              <span className="app-settings-label">{t.nav.account}</span>
              <NavLink to="/settings" className="app-menu-item" onClick={() => setSettingsOpen(false)}>
                {t.nav.settings}
              </NavLink>
              {isLocalDev && (
                <button onClick={() => void switchDevRole()} className="app-logout-button">
                  {t.nav.devSwitch(otherDevRole)}
                </button>
              )}
              {canLogout && (
                <button onClick={logout} className="app-logout-button">
                  {t.nav.logout}
                </button>
              )}
            </div>
          )}
        </div>

        {menuOpen && (
          <>
            <div className="app-mobile-backdrop" onClick={() => setMenuOpen(false)} />
            <div id="app-mobile-menu" className="app-mobile-menu">
              <nav className="app-mobile-nav">
                {navItems.map(({ to, key }) => (
                  <NavLink key={to} to={to} className={mobileLinkClass} onClick={() => setMenuOpen(false)}>
                    {t.nav[key]}
                  </NavLink>
                ))}
              </nav>
              <div className="app-mobile-footer">
                <NavLink to="/settings" className="app-mobile-logout app-mobile-item" onClick={() => setMenuOpen(false)}>
                  <Settings size={18} />
                  {t.nav.settings}
                </NavLink>
                {isLocalDev && (
                  <button onClick={() => { setMenuOpen(false); void switchDevRole(); }} className="app-mobile-logout app-mobile-dev-switch">
                    <Repeat size={18} />
                    {t.nav.devSwitch(otherDevRole)}
                  </button>
                )}
                {canLogout && (
                  <button onClick={logout} className="app-mobile-logout">
                    <LogOut size={18} />
                    {t.nav.logout}
                  </button>
                )}
              </div>
            </div>
          </>
        )}
      </header>

      <main className="app-main">
        {children}
      </main>
    </div>
  );
};
