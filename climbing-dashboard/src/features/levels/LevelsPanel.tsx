import { useState, type FormEvent } from "react";
import { Check, Pencil, Plus, Trash2, X } from "lucide-react";
import { errorMessage } from "../../api/api";
import { levelsApi, type Level } from "../../api/levels/service";
import { useT } from "../../i18n/useI18n";

/** Справочник уровней тренера: добавить, переименовать, удалить. */
export const LevelsPanel = ({ levels, onChange }: { levels: Level[]; onChange: (levels: Level[]) => void }) => {
  const t = useT().levels;
  const tc = useT().common;
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const run = async (action: () => Promise<void>, fallback: string) => {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (actionError) {
      setError(errorMessage(actionError, fallback));
    } finally {
      setBusy(false);
    }
  };

  const add = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    void run(async () => {
      onChange([...levels, await levelsApi.create(name.trim())]);
      setName("");
    }, t.saveFailed);
  };

  const rename = (event: FormEvent) => {
    event.preventDefault();
    if (!editing?.name.trim()) return;
    void run(async () => {
      const renamed = await levelsApi.rename(editing.id, editing.name.trim());
      onChange(levels.map((level) => (level.id === renamed.id ? renamed : level)));
      setEditing(null);
    }, t.saveFailed);
  };

  const remove = (level: Level) => {
    if (!window.confirm(t.confirmDelete(level.name))) return;
    void run(async () => {
      await levelsApi.delete(level.id);
      onChange(levels.filter(({ id }) => id !== level.id));
    }, t.deleteFailed);
  };

  return (
    <div className="wk-panel">
      <p className="wk-panel-title">{t.title}</p>
      <p className="wk-panel-hint">{t.hint}</p>
      {error && <p className="timer-form-error" role="alert">{error}</p>}
      {levels.length > 0 && (
        <ul className="level-list">
          {levels.map((level) => (
            <li key={level.id} className="level-row">
              {editing?.id === level.id ? (
                <form className="wk-inline-form level-edit" onSubmit={rename}>
                  <input value={editing.name} onChange={(event) => setEditing({ ...editing, name: event.target.value })} maxLength={40} aria-label={t.name} autoFocus />
                  <button type="submit" className="timer-icon-button" aria-label={tc.save} disabled={busy}><Check size={14} /></button>
                  <button type="button" className="timer-icon-button" aria-label={tc.cancel} onClick={() => setEditing(null)}><X size={14} /></button>
                </form>
              ) : (
                <>
                  <span className="level-name">{level.name}</span>
                  <button type="button" className="timer-icon-button" aria-label={t.renameNamed(level.name)} onClick={() => setEditing({ id: level.id, name: level.name })}><Pencil size={14} /></button>
                  <button type="button" className="timer-icon-button timer-icon-danger" aria-label={t.deleteNamed(level.name)} disabled={busy} onClick={() => remove(level)}><Trash2 size={14} /></button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      <form className="wk-inline-form level-add" onSubmit={add}>
        <input value={name} onChange={(event) => setName(event.target.value)} placeholder={t.placeholder} maxLength={40} aria-label={t.name} />
        <button type="submit" className="timer-reset wk-small-button" disabled={busy || !name.trim()}><Plus size={14} /> {t.add}</button>
      </form>
    </div>
  );
};
