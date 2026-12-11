import { useState, type FormEvent } from "react";
import { Trash2 } from "lucide-react";
import { errorMessage } from "../../api/api";
import { personName } from "../../api/groups/service";
import { workoutsApi } from "../../api/workouts/service";
import type { WorkoutNote } from "../../api/workouts/types";
import { useAuth } from "../auth/useAuth";
import { formatNoteDate, todayIso } from "./workoutFormat";

type Props = {
  workoutId: string;
  itemId: string;
  notes: WorkoutNote[];
  onChange: (notes: WorkoutNote[]) => void;
};

/** История заметок к упражнению: «12 ноября — 5 кг», «12 декабря — 10 кг». */
export const ItemNotes = ({ workoutId, itemId, notes, onChange }: Props) => {
  const { user } = useAuth();
  const [date, setDate] = useState(todayIso);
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
      setError(errorMessage(addError, "Не удалось сохранить заметку."));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (note: WorkoutNote) => {
    if (!window.confirm("Удалить заметку?")) return;
    try {
      await workoutsApi.deleteNote(workoutId, itemId, note.id);
      onChange(notes.filter(({ id }) => id !== note.id));
    } catch (deleteError) {
      setError(errorMessage(deleteError, "Не удалось удалить заметку."));
    }
  };

  return (
    <div className="wk-notes">
      <p className="wk-notes-title">Заметки</p>
      {notes.length > 0 && (
        <ul className="wk-notes-list">
          {notes.map((note) => (
            <li key={note.id}>
              <span className="wk-note-date">{formatNoteDate(note.date)}</span>
              <span className="wk-note-text">
                {note.userId !== user?.id && <strong>{personName(note.user)}: </strong>}
                {note.text}
              </span>
              {note.userId === user?.id && (
                <button type="button" className="timer-icon-button" aria-label="Удалить заметку" onClick={() => void remove(note)}>
                  <Trash2 size={13} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      <form className="wk-note-form" onSubmit={add}>
        <input type="date" value={date} onChange={(event) => setDate(event.target.value || todayIso())} aria-label="Дата заметки" required />
        <input value={text} onChange={(event) => setText(event.target.value)} placeholder="Например: 10 кг, 3 × 8, легко" maxLength={1000} aria-label="Текст заметки" />
        <button type="submit" className="timer-reset wk-small-button" disabled={saving || !text.trim()}>{saving ? "…" : "Записать"}</button>
      </form>
      {error && <p className="timer-form-error" role="alert">{error}</p>}
    </div>
  );
};
