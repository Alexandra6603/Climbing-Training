import { useState, type FormEvent } from "react";
import { Trash2 } from "lucide-react";
import { errorMessage } from "../../api/api";
import { workoutsApi } from "../../api/workouts/service";
import type { WorkoutNote } from "../../api/workouts/types";
import { formatNoteDate, todayIso } from "./workoutFormat";
import { useT } from "../../i18n/useI18n";

type Props = {
  workoutId: string;
  itemId: string;
  notes: WorkoutNote[];
  onChange: (notes: WorkoutNote[]) => void;
};

/** История заметок к упражнению: «12 ноября — 5 кг», «12 декабря — 10 кг». */
export const ItemNotes = ({ workoutId, itemId, notes, onChange }: Props) => {
  const [date, setDate] = useState(todayIso);
  const t = useT().workouts;
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const add = async (event: FormEvent) => {
    event.preventDefault();
    if (!text.trim()) return;
    try {
      setSaving(true);
      setError("");
      const note = await workoutsApi.addNote(workoutId, itemId, { date, text: text.trim() });
      onChange([note, ...notes].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)));
      setText("");
    } catch (addError) {
      setError(errorMessage(addError, t.noteSaveFailed));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (note: WorkoutNote) => {
    if (!window.confirm(t.confirmDeleteNote)) return;
    try {
      await workoutsApi.deleteNote(workoutId, itemId, note.id);
      onChange(notes.filter(({ id }) => id !== note.id));
    } catch (deleteError) {
      setError(errorMessage(deleteError, t.noteDeleteFailed));
    }
  };

  return (
    <div className="wk-notes">
      <p className="wk-notes-title">{t.myNotes} <span>{t.onlyYouSee}</span></p>
      {notes.length > 0 && (
        <ul className="wk-notes-list">
          {notes.map((note) => (
            <li key={note.id}>
              <span className="wk-note-date">{formatNoteDate(note.date)}</span>
              <span className="wk-note-text">{note.text}</span>
              <button type="button" className="timer-icon-button" aria-label={t.deleteNote} onClick={() => void remove(note)}>
                <Trash2 size={13} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <form className="wk-note-form" onSubmit={add}>
        <input type="date" value={date} onChange={(event) => setDate(event.target.value || todayIso())} aria-label={t.noteDate} required />
        <input value={text} onChange={(event) => setText(event.target.value)} placeholder={t.notePlaceholderShort} maxLength={1000} aria-label={t.noteText} />
        <button type="submit" className="timer-reset wk-small-button" disabled={saving || !text.trim()}>{saving ? "…" : t.record}</button>
      </form>
      {error && <p className="timer-form-error" role="alert">{error}</p>}
    </div>
  );
};
