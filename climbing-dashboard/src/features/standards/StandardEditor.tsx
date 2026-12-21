import { useState, type FormEvent } from "react";
import axios from "axios";
import { Trash2 } from "lucide-react";
import { standardsApi } from "../../api/standards/service";
import type { Standard, StandardUnit } from "../../api/standards/types";
import { useI18n } from "../../i18n/useI18n";

const UNITS: StandardUnit[] = ["kg", "cm", "sec", "rep"];

type Props = {
  /** Свой норматив для правки; без него — создание нового. */
  standard?: Standard;
  /** Сколько результатов уже внесено: тогда единицу не поменять, а удаление сотрёт их. */
  resultsCount: number;
  onSaved: () => void;
};

/** Создание и правка личного норматива: название и единица. Есть у всех, у тренера тоже. */
export const StandardEditor = ({ standard, resultsCount, onSaved }: Props) => {
  const { t: dict } = useI18n();
  const t = dict.standards;
  const [name, setName] = useState(standard?.name ?? "");
  const [unit, setUnit] = useState<StandardUnit>(standard?.unit ?? "kg");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const unitLocked = Boolean(standard) && resultsCount > 0;

  const run = async (action: () => Promise<unknown>) => {
    setSaving(true);
    setError(null);
    try {
      await action();
      onSaved();
    } catch (err: unknown) {
      setError(axios.isAxiosError<{ message?: string }>(err) ? err.response?.data?.message ?? t.saveFailed : t.unexpected);
    } finally {
      setSaving(false);
    }
  };

  const save = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) { setError(t.standardNameRequired); return; }
    const input = { name: name.trim(), unit };
    void run(() => standard ? standardsApi.updateStandard(standard.id, input) : standardsApi.createStandard(input));
  };

  return (
    <form className="flex flex-col gap-4" onSubmit={save}>
      <label className="timer-field">
        <span>{t.standardName}</span>
        <input
          type="text"
          value={name}
          maxLength={60}
          placeholder={t.standardNamePlaceholder}
          onChange={(event) => { setName(event.target.value); setError(null); }}
          autoFocus={!standard}
        />
      </label>

      <fieldset className="exercise-form-fieldset">
        <legend>{t.standardUnit}</legend>
        <div className="exercise-form-options grid grid-cols-2 gap-2">
          {UNITS.map((option) => (
            <button
              type="button"
              key={option}
              disabled={unitLocked && option !== unit}
              className={`exercise-form-option${unit === option ? " is-active" : ""} disabled:opacity-40`}
              aria-pressed={unit === option}
              onClick={() => setUnit(option)}
            >
              {t.unitNames[option]}
            </button>
          ))}
        </div>
        {unitLocked && <p className="mt-2 text-sm text-gray-500">{t.unitLocked}</p>}
      </fieldset>

      {error && <p className="text-sm text-red-600" role="alert">{error}</p>}

      <button type="submit" disabled={saving} className="min-h-11 cursor-pointer rounded-md bg-blue-500 px-4 py-2 text-white disabled:opacity-60">
        {standard ? dict.common.save : t.createStandard}
      </button>

      {standard && (confirmDelete ? (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-gray-500">{resultsCount ? t.deleteStandardWithResults(resultsCount) : t.deleteStandardEmpty}</p>
          <div className="flex gap-2">
            <button type="button" className="min-h-11 flex-1 cursor-pointer rounded-md border px-4 py-2" onClick={() => setConfirmDelete(false)}>
              {dict.common.cancel}
            </button>
            <button type="button" disabled={saving} className="min-h-11 flex-1 cursor-pointer rounded-md bg-red-500 px-4 py-2 text-white disabled:opacity-60" onClick={() => void run(() => standardsApi.deleteStandard(standard.id))}>
              {t.historyDeleteConfirm}
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className="flex min-h-11 cursor-pointer items-center justify-center rounded-md border border-red-300 px-4 py-2 text-red-600" onClick={() => setConfirmDelete(true)}>
          <Trash2 className="mr-2 h-4 w-4" />
          {t.deleteStandard}
        </button>
      ))}
    </form>
  );
};
