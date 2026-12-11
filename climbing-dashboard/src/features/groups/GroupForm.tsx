import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, Link2, UserPlus, UsersRound } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { errorMessage } from "../../api/api";
import { groupsApi } from "../../api/groups/service";

const steps = [
  { icon: UsersRound, text: "Назови группу — например, «Сборная» или «Новички, вторник»." },
  { icon: Link2, text: "Отправь ученикам ссылку-приглашение со страницы группы." },
  { icon: UserPlus, text: "Ученики открывают её в Telegram и видят тренировки группы." },
];

/** Создание группы (/groups/new) и переименование (/groups/:id/edit). Только для тренера. */
export const GroupForm = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const editing = Boolean(id);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(editing);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id) return;
    groupsApi.get(id)
      .then((group) => {
        if (group.role !== "TRAINER") throw new Error("not trainer");
        setName(group.name);
      })
      .catch(() => setError("Группа не найдена или ты не её тренер."))
      .finally(() => setLoading(false));
  }, [id]);

  const back = () => navigate(id ? `/groups/${id}` : "/groups");

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    try {
      setSaving(true);
      setError("");
      if (id) {
        await groupsApi.rename(id, trimmed);
        navigate(`/groups/${id}`, { replace: true });
      } else {
        const group = await groupsApi.create(trimmed);
        navigate(`/groups/${group.id}`, { replace: true });
      }
    } catch (saveError) {
      setError(errorMessage(saveError, "Не удалось сохранить группу."));
      setSaving(false);
    }
  };

  if (loading) return <div className="timer-form-page">Загружаем группу…</div>;

  return (
    <section className="timer-form-page exercise-form-page">
      <button type="button" className="timer-form-back" onClick={back}><ArrowLeft size={16} /> {id ? "К группе" : "К группам"}</button>
      <p className="timer-eyebrow">ГРУППА</p>
      <h1 className="timer-form-title">{editing ? "Переименовать группу" : "Новая группа"}</h1>

      <form className="timer-form" onSubmit={save}>
        {error && <p className="timer-form-error" role="alert">{error}</p>}
        <label className="timer-field">
          <span>Название</span>
          <input
            type="text"
            value={name}
            onChange={(event) => { setName(event.target.value); setError(""); }}
            placeholder="Например, Сборная"
            maxLength={80}
            required
            autoFocus
          />
        </label>

        {!editing && (
          <ol className="wk-steps">
            {steps.map(({ icon: Icon, text }, index) => (
              <li key={text}>
                <span className="wk-card-icon"><Icon size={16} /></span>
                <span><strong>{index + 1}.</strong> {text}</span>
              </li>
            ))}
          </ol>
        )}

        <div className="timer-form-actions">
          <button type="button" className="timer-reset" onClick={back}>Отмена</button>
          <button type="submit" className="timer-primary" disabled={saving || !name.trim()}>
            {saving ? "Сохраняем…" : editing ? "Сохранить" : "Создать группу"}
          </button>
        </div>
      </form>
    </section>
  );
};
