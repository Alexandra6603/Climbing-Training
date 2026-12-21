import { useState } from "react";
import axios from "axios";
import { Plus, Trash2, X } from "lucide-react";
import { standardsApi } from "../../api/standards/service";
import type { Standard, StandardsAttempt, StandardsHistoryEntry } from "../../api/standards/types";
import { isValidDecimal } from "../../shared/functions";
import { useI18n } from "../../i18n/useI18n";

type Column = { key: number; date: string; values: Record<string, string> };

type Props = {
  standards: Standard[];
  /** Правка одной прошлой сдачи; без него — внесение нескольких сдач сразу. */
  attempt?: StandardsAttempt;
  onSaved: () => void;
};

/** Сегодня по местному времени в формате YYYY-MM-DD — верхняя граница даты сдачи. */
const today = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
};

const emptyColumn = (key: number): Column => ({ key, date: "", values: {} });

const columnFromAttempt = (attempt: StandardsAttempt): Column => ({
  key: 0,
  // Прошлые сдачи хранятся на полдень UTC, поэтому дата в UTC и есть день сдачи.
  date: new Date(attempt.date).toISOString().slice(0, 10),
  values: Object.fromEntries(Object.entries(attempt.values).map(([id, value]) => [id, String(value)])),
});

/**
 * Таблица прошлых сдач: строки — нормативы, столбцы — даты. Пустые ячейки не сохраняются,
 * полностью пустой столбец пропускается.
 */
export const HistoryEditor = ({ standards, attempt, onSaved }: Props) => {
  const { t: dict, locale } = useI18n();
  const t = dict.standards;
  const [columns, setColumns] = useState<Column[]>(() =>
    attempt ? [columnFromAttempt(attempt)] : [emptyColumn(0), emptyColumn(1)]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const maxDate = today();

  const update = (key: number, patch: (column: Column) => Column) => {
    setError(null);
    setColumns((prev) => prev.map((column) => column.key === key ? patch(column) : column));
  };

  const setValue = (key: number, standard: Standard, raw: string) => {
    if (!isValidDecimal(raw) || ((standard.unit === "sec" || standard.unit === "rep") && /[.,]/.test(raw))) return;
    update(key, (column) => ({ ...column, values: { ...column.values, [standard.id]: raw.replace(",", ".") } }));
  };

  const addColumn = () => setColumns((prev) => [...prev, emptyColumn(Math.max(-1, ...prev.map((c) => c.key)) + 1)]);
  const removeColumn = (key: number) => setColumns((prev) => prev.filter((column) => column.key !== key));

  /** Проверяет столбцы и собирает записи для API; при ошибке возвращает текст ошибки. */
  const toEntries = (): StandardsHistoryEntry[] | string => {
    const entries: StandardsHistoryEntry[] = [];
    for (const column of columns) {
      const filled = Object.entries(column.values).filter(([, value]) => value.trim() !== "" && value !== ".");
      if (!filled.length && !column.date) continue;
      if (!column.date) return t.historyNeedDate;
      if (column.date > maxDate) return t.historyFutureDate;
      if (!filled.length) return t.historyNeedValue(new Date(`${column.date}T12:00:00`).toLocaleDateString(locale));
      entries.push({ date: column.date, values: Object.fromEntries(filled.map(([id, value]) => [id, Number(value)])) });
    }
    return entries.length ? entries : t.historyEmpty;
  };

  const save = async () => {
    const entries = toEntries();
    if (typeof entries === "string") { setError(entries); return; }
    setSaving(true);
    try {
      if (attempt) await standardsApi.updateHistory(attempt.id, entries[0]);
      else await standardsApi.addHistory(entries);
      onSaved();
    } catch (err: unknown) {
      setError(axios.isAxiosError<{ message?: string }>(err) ? err.response?.data?.message ?? t.saveFailed : t.unexpected);
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!attempt) return;
    setSaving(true);
    try {
      await standardsApi.deleteHistory(attempt.id);
      onSaved();
    } catch {
      setError(t.deleteFailed);
    } finally {
      setSaving(false);
    }
  };

  const cell = "border border-gray-200 p-1.5 dark:border-gray-800";
  const input = "w-full min-w-0 rounded border border-gray-300 bg-transparent px-2 py-1.5 text-center dark:border-gray-700";

  return (
    <>
      {!attempt && <p className="text-sm text-gray-500">{t.historyHint}</p>}
      <div className="max-h-[55vh] max-w-full overflow-auto rounded-lg border border-gray-200 dark:border-gray-800">
        <table className="w-max border-collapse text-sm">
          <thead>
            <tr>
              <th className={`${cell} sticky left-0 top-0 z-[2] bg-gray-50 dark:bg-gray-900`} />
              {columns.map((column, index) => (
                <th key={column.key} className={`${cell} sticky top-0 z-[1] w-36 bg-gray-50 font-normal dark:bg-gray-900`}>
                  <div className="flex items-center gap-1">
                    <input
                      type="date"
                      className={input}
                      max={maxDate}
                      value={column.date}
                      aria-label={t.historyDateLabel(index + 1)}
                      onChange={(event) => update(column.key, (c) => ({ ...c, date: event.target.value }))}
                    />
                    {!attempt && columns.length > 1 && (
                      <button type="button" className="cursor-pointer p-1 text-gray-500" onClick={() => removeColumn(column.key)} aria-label={t.historyRemoveColumn(index + 1)}>
                        <X size={14} />
                      </button>
                    )}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {standards.map((standard) => (
              <tr key={standard.id}>
                <th scope="row" className={`${cell} sticky left-0 z-[1] min-w-28 max-w-36 bg-white px-3 text-left font-semibold leading-snug dark:bg-gray-950`}>
                  {standard.name}, {dict.dashboard.units[standard.unit] ?? standard.unit}
                </th>
                {columns.map((column, index) => (
                  <td key={column.key} className={cell}>
                    <input
                      type="text"
                      inputMode={standard.unit === "sec" || standard.unit === "rep" ? "numeric" : "decimal"}
                      className={input}
                      value={column.values[standard.id] ?? ""}
                      aria-label={`${standard.name}, ${t.historyDateLabel(index + 1)}`}
                      onChange={(event) => setValue(column.key, standard, event.target.value)}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {!attempt && (
        <button type="button" className="flex min-h-11 cursor-pointer items-center justify-center rounded-md border px-4 py-2" onClick={addColumn}>
          <Plus className="mr-2 h-4 w-4" />
          {t.historyAddDate}
        </button>
      )}

      {error && <p className="text-sm text-red-600" role="alert">{error}</p>}

      <button type="button" disabled={saving} className="min-h-11 cursor-pointer rounded-md bg-blue-500 px-4 py-2 text-white disabled:opacity-60" onClick={save}>
        {dict.common.save}
      </button>

      {attempt && (confirmDelete ? (
        <div className="flex gap-2">
          <button type="button" className="min-h-11 flex-1 cursor-pointer rounded-md border px-4 py-2" onClick={() => setConfirmDelete(false)}>
            {dict.common.cancel}
          </button>
          <button type="button" disabled={saving} className="min-h-11 flex-1 cursor-pointer rounded-md bg-red-500 px-4 py-2 text-white disabled:opacity-60" onClick={remove}>
            {t.historyDeleteConfirm}
          </button>
        </div>
      ) : (
        <button type="button" className="flex min-h-11 cursor-pointer items-center justify-center rounded-md border border-red-300 px-4 py-2 text-red-600" onClick={() => setConfirmDelete(true)}>
          <Trash2 className="mr-2 h-4 w-4" />
          {t.historyDelete}
        </button>
      ))}
    </>
  );
};
