import { LANGUAGES, type Language } from './language';
import { useI18n } from './useI18n';

/** Переключатель RU / EN. onChange — если нужно не только сменить язык, но и сохранить его в профиле. */
export const LanguageToggle = ({ onChange, compact = false, disabled = false }: { onChange?: (language: Language) => void; compact?: boolean; disabled?: boolean }) => {
  const { language, setLanguage, t } = useI18n();
  const choose = (next: Language) => {
    if (next === language) return;
    if (onChange) onChange(next);
    else setLanguage(next);
  };

  return (
    <div className={`language-toggle${compact ? ' is-compact' : ''}`} role="radiogroup" aria-label={t.language.switchTo}>
      {LANGUAGES.map((option) => (
        <button
          key={option}
          type="button"
          role="radio"
          aria-checked={option === language}
          className={option === language ? 'is-active' : ''}
          disabled={disabled}
          onClick={() => choose(option)}
        >
          {compact ? option.toUpperCase() : t.language[option]}
        </button>
      ))}
    </div>
  );
};
