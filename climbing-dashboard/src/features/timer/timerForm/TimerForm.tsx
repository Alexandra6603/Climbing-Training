import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import type { TimerConfig } from "../types";
import { timersApi, type TimerInput } from "../../../api/timers/service";
import { useT } from "../../../i18n/useI18n";
import type { Dict } from "../../../i18n/ru";

const emptyTimer: TimerConfig = {
  id: "",
  name: "",
  prep: 10,
  work: 30,
  rest: 15,
  cycles: 5,
  sets: 1,
  restBetweenSets: 60,
};

type TimerNumberKey = "prep" | "work" | "rest" | "cycles" | "sets" | "restBetweenSets";

const fieldsFor = (t: Dict["timer"]): { key: TimerNumberKey; label: string }[] => [
  { key: "prep", label: t.fieldPrep },
  { key: "work", label: t.fieldWork },
  { key: "rest", label: t.fieldRest },
  { key: "cycles", label: t.fieldCycles },
  { key: "sets", label: t.fieldSets },
  { key: "restBetweenSets", label: t.fieldRestBetweenSets },
];

const toNumericDrafts = (timer: TimerConfig): Record<TimerNumberKey, string> => ({
  prep: String(timer.prep),
  work: String(timer.work),
  rest: String(timer.rest),
  cycles: String(timer.cycles),
  sets: String(timer.sets),
  restBetweenSets: String(timer.restBetweenSets),
});

export const TimerForm = () => {
  const navigate = useNavigate();
  const t = useT().timer;
  const tc = useT().common;
  const fields = fieldsFor(t);
  const { id } = useParams<{ id: string }>();
  const editing = Boolean(id);
  const [config, setConfig] = useState<TimerConfig>({ ...emptyTimer });
  const [numericDrafts, setNumericDrafts] = useState(() => toNumericDrafts(emptyTimer));
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(editing);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!id) return;
    timersApi.get(id)
      .then((timer) => {
        setConfig(timer);
        setNumericDrafts(toNumericDrafts(timer));
      })
      .catch(() => setError(t.loadFailed))
      .finally(() => setLoading(false));
  }, [id, t]);

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const timerName = config.name ?? "";
    if (!timerName.trim()) {
      setError(t.nameRequired);
      return;
    }
    if (fields.some(({ key }) => {
      const value = numericDrafts[key];
      const minimum = key === "cycles" || key === "sets" ? 1 : 0;
      return !/^\d+$/.test(value) || Number(value) < minimum;
    })) {
      setError(t.invalidNumbers);
      return;
    }

    const values = Object.fromEntries(
      fields.map(({ key }) => [key, Number(numericDrafts[key])]),
    ) as Record<TimerNumberKey, number>;
    const input: TimerInput = {
      name: timerName.trim(),
      ...values,
    };
    try {
      setSaving(true);
      setError("");
      if (id) await timersApi.update(id, input);
      else await timersApi.create(input);
      navigate("/timer/list");
    } catch {
      setError(t.saveFailed);
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="timer-form-page">{t.loading}</div>;
  }

  if (editing && config.id !== id) {
    return (
      <section className="timer-form-page">
        <p className="timer-form-error" role="alert">{error || t.notFound}</p>
        <button type="button" className="timer-form-back" onClick={() => navigate("/timer/list")}>
          <ArrowLeft size={16} /> {t.toList}
        </button>
      </section>
    );
  }

  return (
    <section className="timer-form-page">
      <button type="button" className="timer-form-back" onClick={() => navigate("/timer/list")}>
        <ArrowLeft size={16} /> {t.toList}
      </button>
      <p className="timer-eyebrow">{t.formEyebrow}</p>
      <h1 className="timer-form-title">{editing ? t.editTitle : t.newTitle}</h1>
      <form className="timer-form" onSubmit={save}>
        {error && <p className="timer-form-error" role="alert">{error}</p>}
        <label className="timer-field timer-field-name">
          <span>{t.name}</span>
          <input
            type="text"
            value={config.name ?? ""}
            onChange={(event) => setConfig((current) => ({ ...current, name: event.target.value }))}
            placeholder={t.namePlaceholder}
            maxLength={100}
            required
          />
        </label>
        <div className="timer-form-grid">
          {fields.map(({ key, label }) => (
            <label className="timer-field" key={key}>
              <span>{label}</span>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                value={numericDrafts[key]}
                onChange={(event) => {
                  setNumericDrafts((current) => ({ ...current, [key]: event.target.value }));
                  setError("");
                }}
                onBlur={() => setNumericDrafts((current) => ({
                  ...current,
                  [key]: current[key].replace(/^0+(?=\d)/, ""),
                }))}
                aria-label={label}
              />
            </label>
          ))}
        </div>
        <div className="timer-form-actions">
          <button type="button" className="timer-reset" onClick={() => navigate("/timer/list")}>{tc.cancel}</button>
          <button type="submit" className="timer-primary" disabled={saving}>{saving ? tc.saving : editing ? t.saveChanges : t.create}</button>
        </div>
      </form>
    </section>
  );
};
