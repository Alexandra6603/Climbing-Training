import type { Level } from "../../api/levels/service";
import { useT } from "../../i18n/useI18n";

/** Переключатели «для каких уровней»: можно выбрать несколько. */
export const LevelToggles = ({ levels, selected, onChange, disabled = false }: {
  levels: Level[];
  selected: string[];
  onChange: (levelIds: string[]) => void;
  disabled?: boolean;
}) => {
  const t = useT().levels;
  if (!levels.length) return null;
  const toggle = (levelId: string) => onChange(selected.includes(levelId)
    ? selected.filter((id) => id !== levelId)
    : levels.map(({ id }) => id).filter((id) => id === levelId || selected.includes(id)));

  return (
    <div className="level-toggles" role="group" aria-label={t.forLevels}>
      {levels.map((level) => {
        const active = selected.includes(level.id);
        return (
          <button type="button" key={level.id} className={`level-toggle${active ? " is-active" : ""}`} aria-pressed={active} disabled={disabled} onClick={() => toggle(level.id)}>
            {level.name}
          </button>
        );
      })}
    </div>
  );
};

/** Выбранные уровни — просто подписи, без нажатия. Ничего не выбрано — ничего не показываем. */
export const LevelChips = ({ levels, selected }: { levels: Level[]; selected: string[] }) => {
  const t = useT().levels;
  const chosen = levels.filter(({ id }) => selected.includes(id));
  if (!chosen.length) return null;
  return (
    <ul className="level-toggles level-chips" aria-label={t.forLevels}>
      {chosen.map((level) => <li key={level.id} className="level-chip">{level.name}</li>)}
    </ul>
  );
};
