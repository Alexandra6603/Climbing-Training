import { useState, type FormEvent } from "react";
import { Trash2 } from "lucide-react";
import { errorMessage } from "../../api/api";
import { workoutsApi } from "../../api/workouts/service";
import type { WorkoutNote } from "../../api/workouts/types";
import { formatNoteDate, todayIso } from "./workoutFormat";
import { useT } from "../../i18n/useI18n";
import { getLocale } from "../../i18n/language";

type Props = {
  workoutId: string;
  itemId: string;
  /** Упражнение с отягощением — рядом с заметкой можно записать вес. */
  withWeight: boolean;
  notes: WorkoutNote[];
  onChange: (notes: WorkoutNote[]) => void;
};

/** Вес из поля ввода: запятая как десятичный разделитель, пусто — null, мусор — NaN. */
const parseWeight = (value: string) => {
  const normalized = value.trim().replace(",", ".");
  return normalized ? Number(normalized) : null;
};

const isValidWeight = (weight: number | null) => weight === null || (Number.isFinite(weight) && weight >= 0 && weight <= 500);

/** История заметок к упражнению: «12 ноября — 5 кг», «12 декабря — 10 кг · легко». */
export const ItemNotes = ({ workoutId, itemId, withWeight, notes, onChange }: Props) => {
  const [date, setDate] = useState(todayIso);
  const t = useT().workouts;
  const [text, setText] = useState("");
  const [weight, setWeight] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const weightKg = withWeight ? parseWeight(weight) : null;
  const canSave = isValidWeight(weightKg) && (text.trim() !== "" || weightKg !== null);

  const add = async (event: FormEvent) => {
    event.preventDefault();
    if (!canSave) return;
    try {
      setSaving(true);
      setError("");
      const note = await workoutsApi.addNote(workoutId, itemId, { date, text: text.trim(), weightKg });
      onChange([note, ...notes].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)));
      setText("");
      setWeight("");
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
              <span className="wk-note-text">
                {note.weightKg !== null && <strong className="wk-note-weight-value">{t.noteWeightValue(note.weightKg.toLocaleString(getLocale()))}</strong>}
                {note.weightKg !== null && note.text && " · "}
                {note.text}
              </span>
              <button type="button" className="timer-icon-button" aria-label={t.deleteNote} onClick={() => void remove(note)}>
                <Trash2 size={13} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <form className="wk-note-form" onSubmit={add}>
        <input type="date" value={date} onChange={(event) => setDate(event.target.value || todayIso())} aria-label={t.noteDate} required />
        {withWeight && (
          <input
            type="text"
            inputMode="decimal"
            className="wk-note-weight"
            value={weight}
            onChange={(event) => setWeight(event.target.value)}
            placeholder={t.noteWeight}
            aria-label={t.noteWeightLabel}
            aria-invalid={!isValidWeight(weightKg)}
          />
        )}
        <input className="wk-note-text-input" value={text} onChange={(event) => setText(event.target.value)} placeholder={withWeight ? t.notePlaceholderWeighted : t.notePlaceholderShort} maxLength={1000} aria-label={t.noteText} />
        <button type="submit" className="timer-reset wk-small-button" disabled={saving || !canSave}>{saving ? "…" : t.record}</button>
      </form>
      {error && <p className="timer-form-error" role="alert">{error}</p>}
    </div>
  );
};
