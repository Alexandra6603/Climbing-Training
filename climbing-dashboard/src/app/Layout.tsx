import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useAuth } from '../features/auth/useAuth';
import { Settings, Mountain, Menu, X, LogOut } from "lucide-react";

type Props = {
  children: ReactNode;
};

const navItems = [
  { to: '/dashboard', label: 'Обзор' },
  { to: '/workouts', label: 'Тренировки' },
  { to: '/standards', label: 'Нормативы' },
  { to: '/timer', label: 'Таймер' },
  // { to: '/goals', label: 'Goals' },
] as const;

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `app-nav-link${isActive ? ' is-active' : ''}`;

const mobileLinkClass = ({ isActive }: { isActive: boolean }) =>
  `app-mobile-link${isActive ? ' is-active' : ''}`;

export const Layout = ({ children }: Props) => {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const { logout } = useAuth();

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
          <a className="app-brand" href="/dashboard" aria-label="Crux — главная">
            <span className="app-brand-mark"><Mountain size={18} strokeWidth={2.5} /></span>
            <span>crux<span>.</span></span>
          </a>

          <nav className="app-nav">
            {navItems.map(({ to, label }) => (
              <NavLink key={to} to={to} className={navLinkClass} onClick={() => setSettingsOpen(false)}>
                {label}
              </NavLink>
            ))}
          </nav>

          <button
            onClick={() => setSettingsOpen((prev) => !prev)}
            className="app-settings-button"
            aria-label="Открыть настройки"
            aria-expanded={settingsOpen}
          >
            <Settings className="w-5 h-5" />
          </button>

          <button
            onClick={() => setMenuOpen((prev) => !prev)}
            className="app-menu-button"
            aria-label={menuOpen ? 'Закрыть меню' : 'Открыть меню'}
            aria-expanded={menuOpen}
            aria-controls="app-mobile-menu"
          >
            {menuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>

          {settingsOpen && (
            <div className="app-settings-menu">
              <span className="app-settings-label">АККАУНТ</span>
              <button onClick={logout} className="app-logout-button">
                Выйти из аккаунта
              </button>
            </div>
          )}
        </div>

        {menuOpen && (
          <>
            <div className="app-mobile-backdrop" onClick={() => setMenuOpen(false)} />
            <div id="app-mobile-menu" className="app-mobile-menu">
              <nav className="app-mobile-nav">
                {navItems.map(({ to, label }) => (
                  <NavLink key={to} to={to} className={mobileLinkClass} onClick={() => setMenuOpen(false)}>
                    {label}
                  </NavLink>
                ))}
              </nav>
              <div className="app-mobile-footer">
                <button onClick={logout} className="app-mobile-logout">
                  <LogOut size={18} />
                  Выйти из аккаунта
                </button>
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
