import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft } from "lucide-react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { exercisesApi, type ExerciseFormat, type ExerciseInput } from "../../api/exercises/service";
import { exerciseGroups, findExerciseGroup } from "./exerciseGroups";

type NumberKey = "sets" | "reps" | "workSeconds" | "restSeconds" | "cycles" | "restBetweenSets";
type NumberField = { key: NumberKey; label: string; minimum: number };

const repsFields: NumberField[] = [
  { key: "sets", label: "Подходы", minimum: 1 },
  { key: "reps", label: "Повторения в подходе", minimum: 1 },
];

const timerFields: NumberField[] = [
  { key: "workSeconds", label: "Работа (сек)", minimum: 1 },
  { key: "restSeconds", label: "Отдых между циклами (сек)", minimum: 0 },
  { key: "cycles", label: "Циклов в сете", minimum: 1 },
  { key: "sets", label: "Количество сетов", minimum: 1 },
  { key: "restBetweenSets", label: "Отдых между сетами (сек)", minimum: 0 },
];

const formats: { id: ExerciseFormat; title: string; hint: string }[] = [
  { id: "REPS", title: "На повторы", hint: "Подходы × повторения, например 2 × 5" },
  { id: "TIMER", title: "По таймеру", hint: "Работа и отдых по времени: висы, планки, удержания" },
];

const emptyNumbers: Record<NumberKey, string> = { sets: "", reps: "", workSeconds: "", restSeconds: "", cycles: "", restBetweenSets: "" };
const toDraft = (value: number | null) => (value === null ? "" : String(value));

export const ExerciseForm = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const editing = Boolean(id);
  const [name, setName] = useState("");
  const [category, setCategory] = useState(() => findExerciseGroup(searchParams.get("group")).id);
  const [description, setDescription] = useState("");
  const [format, setFormat] = useState<ExerciseFormat>("REPS");
  const [withWeight, setWithWeight] = useState(false);
  const [numbers, setNumbers] = useState(emptyNumbers);
  const [loading, setLoading] = useState(editing);
  const [notFound, setNotFound] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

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
      setError("Укажи название упражнения.");
      return;
    }
    const invalid = fields.find(({ key, minimum }) => numbers[key] !== "" && (!/^\d+$/.test(numbers[key]) || Number(numbers[key]) < minimum));
    if (invalid) {
      setError(`Поле «${invalid.label}»: укажи целое число${invalid.minimum ? " больше нуля" : ""}.`);
      return;
    }
    const filledTimerFields = timerFields.filter(({ key }) => numbers[key] !== "").length;
    if (format === "TIMER" && filledTimerFields > 0 && filledTimerFields < timerFields.length) {
      setError("Заполни все параметры таймера или оставь их пустыми.");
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
      if (id) await exercisesApi.update(id, input);
      else await exercisesApi.create(input);
      backToList();
    } catch {
      setError("Не удалось сохранить упражнение. Проверь соединение и попробуй ещё раз.");
      setSaving(false);
    }
  };

  if (loading) return <div className="timer-form-page">Загружаем упражнение…</div>;

  if (notFound) {
    return (
      <section className="timer-form-page">
        <p className="timer-form-error" role="alert">Упражнение не найдено. Редактировать можно только свои упражнения.</p>
        <button type="button" className="timer-form-back" onClick={() => backToList()}>
          <ArrowLeft size={16} /> К упражнениям
        </button>
      </section>
    );
  }

  return (
    <section className="timer-form-page exercise-form-page">
      <button type="button" className="timer-form-back" onClick={() => backToList()}>
        <ArrowLeft size={16} /> К упражнениям
      </button>
      <p className="timer-eyebrow">МОИ УПРАЖНЕНИЯ</p>
      <h1 className="timer-form-title">{editing ? "Редактировать упражнение" : "Новое упражнение"}</h1>
      <form className="timer-form" onSubmit={save}>
        {error && <p className="timer-form-error" role="alert">{error}</p>}

        <label className="timer-field">
          <span>Название</span>
          <input
            type="text"
            value={name}
            onChange={(event) => { setName(event.target.value); setError(""); }}
            placeholder="Например, подтягивания с паузой"
            maxLength={100}
            required
          />
        </label>

        <fieldset className="exercise-form-fieldset">
          <legend>Группа</legend>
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

        <label className="timer-field">
          <span>Описание <small>· необязательно</small></span>
          <textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Техника, хват, на что обратить внимание"
            maxLength={1000}
            rows={3}
          />
        </label>

        <fieldset className="exercise-form-fieldset">
          <legend>Как выполняется</legend>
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
            <span>С отягощением <small>— вес будешь записывать в тренировке</small></span>
          </label>
        </fieldset>

        <fieldset className="exercise-form-fieldset">
          <legend>{format === "TIMER" ? "Параметры таймера" : "Подходы и повторения"} <small>· необязательно, можно заполнить позже</small></legend>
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
          <button type="button" className="timer-reset" onClick={() => backToList()}>Отмена</button>
          <button type="submit" className="timer-primary" disabled={saving}>
            {saving ? "Сохраняем…" : editing ? "Сохранить изменения" : "Добавить упражнение"}
          </button>
        </div>
      </form>
    </section>
  );
};
