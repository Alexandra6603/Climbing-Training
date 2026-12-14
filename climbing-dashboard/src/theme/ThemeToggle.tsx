import { Monitor, Moon, Sun } from 'lucide-react';
import { useT } from '../i18n/useI18n';
import { THEME_PREFERENCES, setThemePreference, useThemePreference, type ThemePreference } from './theme';

const ICONS: Record<ThemePreference, typeof Sun> = { system: Monitor, light: Sun, dark: Moon };

/** Переключатель темы: как в системе / светлая / тёмная. Стили — как у переключателя языка. */
export const ThemeToggle = () => {
  const t = useT().theme;
  const preference = useThemePreference();

  return (
    <div className="language-toggle theme-toggle" role="radiogroup" aria-label={t.label}>
      {THEME_PREFERENCES.map((option) => {
        const Icon = ICONS[option];
        return (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={option === preference}
            className={option === preference ? 'is-active' : ''}
            onClick={() => setThemePreference(option)}
          >
            <Icon size={14} aria-hidden="true" />
            {t[option]}
          </button>
        );
      })}
    </div>
  );
};
