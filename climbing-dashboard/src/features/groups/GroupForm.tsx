import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, Link2, UserPlus, UsersRound } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { errorMessage } from "../../api/api";
import { groupsApi } from "../../api/groups/service";
import { useT } from "../../i18n/useI18n";

const stepIcons = [
  { icon: UsersRound, key: "step1" },
  { icon: Link2, key: "step2" },
  { icon: UserPlus, key: "step3" },
] as const;

/** Создание группы (/groups/new) и переименование (/groups/:id/edit). Только для тренера. */
export const GroupForm = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const t = useT().groups;
  const tc = useT().common;
  const steps = stepIcons.map(({ icon, key }) => ({ icon, text: t[key] }));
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
      .catch(() => setError(t.notYours))
      .finally(() => setLoading(false));
  }, [id, t]);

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
      setError(errorMessage(saveError, t.saveFailed));
      setSaving(false);
    }
  };

  if (loading) return <div className="timer-form-page">{t.loading}</div>;

  return (
    <section className="timer-form-page exercise-form-page">
      <button type="button" className="timer-form-back" onClick={back}><ArrowLeft size={16} /> {id ? t.backToGroup : t.backToGroups}</button>
      <p className="timer-eyebrow">{t.eyebrow}</p>
      <h1 className="timer-form-title">{editing ? t.renameTitle : t.newGroup}</h1>

      <form className="timer-form" onSubmit={save}>
        {error && <p className="timer-form-error" role="alert">{error}</p>}
        <label className="timer-field">
          <span>{t.name}</span>
          <input
            type="text"
            value={name}
            onChange={(event) => { setName(event.target.value); setError(""); }}
            placeholder={t.namePlaceholder}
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
          <button type="button" className="timer-reset" onClick={back}>{tc.cancel}</button>
          <button type="submit" className="timer-primary" disabled={saving || !name.trim()}>
            {saving ? tc.saving : editing ? tc.save : t.create}
          </button>
        </div>
      </form>
    </section>
  );
};
