import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft } from "lucide-react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { exercisesApi, type ExerciseFormat, type ExerciseInput } from "../../api/exercises/service";
import { exerciseGroups, findExerciseGroup } from "./exerciseGroups";
import { useT } from "../../i18n/useI18n";
import { useAuth } from "../auth/useAuth";
import { levelsApi } from "../../api/levels/service";
import { LevelToggles } from "../levels/LevelToggles";
import { useLevels } from "../levels/useLevels";
import type { Dict } from "../../i18n/ru";

type NumberKey = "sets" | "reps" | "workSeconds" | "restSeconds" | "cycles" | "restBetweenSets";
type NumberField = { key: NumberKey; label: string; minimum: number };

type ExerciseTexts = Dict["exercises"];

const repsFieldsFor = (t: ExerciseTexts): NumberField[] => [
  { key: "sets", label: t.fieldSets, minimum: 1 },
  { key: "reps", label: t.fieldReps, minimum: 1 },
];

const timerFieldsFor = (t: ExerciseTexts): NumberField[] => [
  { key: "workSeconds", label: t.fieldWork, minimum: 1 },
  { key: "restSeconds", label: t.fieldRest, minimum: 0 },
  { key: "cycles", label: t.fieldCycles, minimum: 1 },
  { key: "sets", label: t.fieldSetsCount, minimum: 1 },
  { key: "restBetweenSets", label: t.fieldRestBetweenSets, minimum: 0 },
];

const formatsFor = (t: ExerciseTexts): { id: ExerciseFormat; title: string; hint: string }[] => [
  { id: "REPS", title: t.forReps, hint: t.formatRepsHint },
  { id: "TIMER", title: t.byTimer, hint: t.formatTimerHint },
];

const emptyNumbers: Record<NumberKey, string> = { sets: "", reps: "", workSeconds: "", restSeconds: "", cycles: "", restBetweenSets: "" };
const toDraft = (value: number | null) => (value === null ? "" : String(value));

export const ExerciseForm = () => {
  const navigate = useNavigate();
  const t = useT().exercises;
  const tc = useT().common;
  const levelsT = useT().levels;
  const repsFields = repsFieldsFor(t);
  const timerFields = timerFieldsFor(t);
  const formats = formatsFor(t);
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const editing = Boolean(id);
  const [name, setName] = useState("");
  const [category, setCategory] = useState<string>(() => findExerciseGroup(searchParams.get("group")).id);
  const [description, setDescription] = useState("");
  const [format, setFormat] = useState<ExerciseFormat>("REPS");
  const [withWeight, setWithWeight] = useState(false);
  const [numbers, setNumbers] = useState(emptyNumbers);
  const [loading, setLoading] = useState(editing);
  const [notFound, setNotFound] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const { user } = useAuth();
  const [levels] = useLevels(user?.profileType === "TRAINER");
  const [levelIds, setLevelIds] = useState<string[]>([]);
  const [savedLevelIds, setSavedLevelIds] = useState<string[]>([]);

  const backToList = (group = category) => navigate(`/exercises?group=${group}`);

  useEffect(() => {
    if (!id) return;
    exercisesApi.get(id)
      .then((exercise) => {
        setName(exercise.name);
        setCategory(exercise.category);
        setDescription(exercise.description ?? "");
        setFormat(exercise.format);
        setWithWeight(exercise.withWeight);
        setLevelIds(exercise.levelIds ?? []);
        setSavedLevelIds(exercise.levelIds ?? []);
        setNumbers({
          sets: toDraft(exercise.sets),
          reps: toDraft(exercise.reps),
          workSeconds: toDraft(exercise.workSeconds),
          restSeconds: toDraft(exercise.restSeconds),
          cycles: toDraft(exercise.cycles),
          restBetweenSets: toDraft(exercise.restBetweenSets),
        });
      })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [id]);

  const fields = format === "TIMER" ? timerFields : repsFields;

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!name.trim()) {
      setError(t.nameRequired);
      return;
    }
    const invalid = fields.find(({ key, minimum }) => numbers[key] !== "" && (!/^\d+$/.test(numbers[key]) || Number(numbers[key]) < minimum));
    if (invalid) {
      setError(t.invalidNumber(invalid.label, invalid.minimum > 0));
      return;
    }
    const filledTimerFields = timerFields.filter(({ key }) => numbers[key] !== "").length;
    if (format === "TIMER" && filledTimerFields > 0 && filledTimerFields < timerFields.length) {
      setError(t.timerIncomplete);
      return;
    }

    const value = (key: NumberKey) => (fields.some((field) => field.key === key) && numbers[key] !== "" ? Number(numbers[key]) : null);
    const input: ExerciseInput = {
      name: name.trim(),
      category,
      description: description.trim() || null,
      format,
      withWeight,
      sets: value("sets"),
      reps: value("reps"),
      workSeconds: value("workSeconds"),
      restSeconds: value("restSeconds"),
      cycles: value("cycles"),
      restBetweenSets: value("restBetweenSets"),
    };

    try {
      setSaving(true);
      setError("");
      const saved = id ? await exercisesApi.update(id, input) : await exercisesApi.create(input);
      const levelsChanged = [...levelIds].sort().join() !== [...savedLevelIds].sort().join();
      if (levels.length && levelsChanged) await levelsApi.setExerciseLevels(saved.id, levelIds);
      backToList();
    } catch {
      setError(t.saveFailed);
      setSaving(false);
    }
  };

  if (loading) return <div className="timer-form-page">{t.loadingOne}</div>;

  if (notFound) {
    return (
      <section className="timer-form-page">
        <p className="timer-form-error" role="alert">{t.notFound}</p>
        <button type="button" className="timer-form-back" onClick={() => backToList()}>
          <ArrowLeft size={16} /> {t.backToList}
        </button>
      </section>
    );
  }

  return (
    <section className="timer-form-page exercise-form-page">
      <button type="button" className="timer-form-back" onClick={() => backToList()}>
        <ArrowLeft size={16} /> {t.backToList}
      </button>
      <p className="timer-eyebrow">{t.formEyebrow}</p>
      <h1 className="timer-form-title">{editing ? t.editTitle : t.newTitle}</h1>
      <form className="timer-form" onSubmit={save}>
        {error && <p className="timer-form-error" role="alert">{error}</p>}

        <label className="timer-field">
          <span>{t.name}</span>
          <input
            type="text"
            value={name}
            onChange={(event) => { setName(event.target.value); setError(""); }}
            placeholder={t.namePlaceholder}
            maxLength={100}
            required
          />
        </label>

        <fieldset className="exercise-form-fieldset">
          <legend>{t.group}</legend>
          <div className="exercise-form-options exercise-form-groups">
            {exerciseGroups.map(({ id: groupId, title, icon: Icon }) => (
              <button
                type="button"
                key={groupId}
                className={`exercise-form-option${category === groupId ? " is-active" : ""}`}
                aria-pressed={category === groupId}
                onClick={() => setCategory(groupId)}
              >
                <Icon size={16} aria-hidden="true" /> {title}
              </button>
            ))}
          </div>
        </fieldset>

        {levels.length > 0 && (
          <fieldset className="exercise-form-fieldset">
            <legend>{levelsT.forLevels} <small>{t.optional}</small></legend>
            <LevelToggles levels={levels} selected={levelIds} onChange={setLevelIds} />
          </fieldset>
        )}

        <label className="timer-field">
          <span>{t.description} <small>{t.optional}</small></span>
          <textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder={t.descriptionPlaceholder}
            maxLength={1000}
            rows={3}
          />
        </label>

        <fieldset className="exercise-form-fieldset">
          <legend>{t.howPerformed}</legend>
          <div className="exercise-form-options exercise-form-formats">
            {formats.map(({ id: formatId, title, hint }) => (
              <button
                type="button"
                key={formatId}
                className={`exercise-form-option exercise-form-format${format === formatId ? " is-active" : ""}`}
                aria-pressed={format === formatId}
                onClick={() => { setFormat(formatId); setError(""); }}
              >
                <strong>{title}</strong>
                <small>{hint}</small>
              </button>
            ))}
          </div>
          <label className="exercise-form-check">
            <input type="checkbox" checked={withWeight} onChange={(event) => setWithWeight(event.target.checked)} />
            <span>{t.weighted} <small>{t.weightedHint}</small></span>
          </label>
        </fieldset>

        <fieldset className="exercise-form-fieldset">
          <legend>{format === "TIMER" ? t.timerParams : t.setsAndReps} <small>{t.optionalLater}</small></legend>
          <div className="timer-form-grid">
            {fields.map(({ key, label }) => (
              <label className="timer-field" key={key}>
                <span>{label}</span>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={numbers[key]}
                  onChange={(event) => { setNumbers((current) => ({ ...current, [key]: event.target.value.trim() })); setError(""); }}
                  aria-label={label}
                />
              </label>
            ))}
          </div>
        </fieldset>

        <div className="timer-form-actions">
          <button type="button" className="timer-reset" onClick={() => backToList()}>{tc.cancel}</button>
          <button type="submit" className="timer-primary" disabled={saving}>
            {saving ? tc.saving : editing ? t.saveChanges : t.addSubmit}
          </button>
        </div>
      </form>
    </section>
  );
};
