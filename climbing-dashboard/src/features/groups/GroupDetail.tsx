import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Copy, Gauge, Pencil, Plus, RefreshCw, Trash2, UserMinus } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { errorMessage } from "../../api/api";
import { groupsApi, inviteLink, personName, type GroupDetail as Group } from "../../api/groups/service";
import { workoutsApi } from "../../api/workouts/service";
import type { WorkoutSummary } from "../../api/workouts/types";
import { WorkoutCards } from "../workouts/WorkoutCards";
import { useI18n } from "../../i18n/useI18n";
import { useLevels } from "../levels/useLevels";

export const GroupDetail = () => {
  const { id = "" } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { t: dict, locale } = useI18n();
  const t = dict.groups;
  const [group, setGroup] = useState<Group | null>(null);
  const [workouts, setWorkouts] = useState<WorkoutSummary[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [levels] = useLevels(group?.role === "TRAINER");

  const load = useCallback(() => Promise.all([groupsApi.get(id), workoutsApi.list({ groupId: id })])
    .then(([detail, list]) => { setGroup(detail); setWorkouts(list); })
    .catch((loadError) => setError(errorMessage(loadError, t.loadFailed)))
    .finally(() => setLoading(false)), [id, t]);

  useEffect(() => { void load(); }, [load]);

  const act = async (action: () => Promise<unknown>, fallback: string) => {
    try {
      setError("");
      await action();
    } catch (actionError) {
      setError(errorMessage(actionError, fallback));
    }
  };

  if (loading) return <div className="exercise-library"><div className="exercise-empty">{t.loading}</div></div>;
  if (!group) {
    return (
      <section className="exercise-library">
        <p className="timer-form-error" role="alert">{error || t.notFound}</p>
        <button type="button" className="timer-form-back" onClick={() => navigate("/groups")}><ArrowLeft size={16} /> {t.backToGroups}</button>
      </section>
    );
  }

  const link = group.role === "TRAINER" ? inviteLink(group.inviteCode) : "";
  const copyLink = () => act(async () => {
    await navigator.clipboard.writeText(link);
    setNotice(t.linkCopied);
  }, t.copyFailed);

  return (
    <section className="exercise-library">
      <button type="button" className="timer-form-back" onClick={() => navigate("/groups")}><ArrowLeft size={16} /> {t.backToGroups}</button>
      <header className="exercise-library-header">
        <div>
          <p className="exercise-library-eyebrow">{t.eyebrow}</p>
          <h1 className="wk-title-row">
            {group.name}
            {group.role === "TRAINER" && (
              <button type="button" className="timer-icon-button" aria-label={t.rename} onClick={() => navigate(`/groups/${group.id}/edit`)}>
                <Pencil size={15} />
              </button>
            )}
          </h1>
          <p className="exercise-library-intro">{t.trainer(personName(group.trainer))}</p>
        </div>
        <div className="exercise-library-count">
          <strong>{group.role === "TRAINER" ? group.members.length : group.memberCount}</strong><span>{t.membersWord(group.role === "TRAINER" ? group.members.length : group.memberCount)}</span>
        </div>
      </header>

      {error && <p className="timer-form-error" role="alert">{error}</p>}

      {group.role === "TRAINER" && (
        <>
          <div className="wk-panel">
            <p className="wk-panel-title">{t.inviteLink}</p>
            <p className="wk-panel-hint">{t.inviteHint}</p>
            <input className="wk-invite" readOnly value={link} onFocus={(event) => event.target.select()} aria-label={t.inviteLink} />
            <div className="wk-actions">
              <button type="button" className="timer-reset wk-small-button" onClick={() => void copyLink()}><Copy size={15} /> {t.copy}</button>
              <button type="button" className="timer-reset wk-small-button" onClick={() => void act(async () => {
                if (!window.confirm(t.confirmRegenerate)) return;
                const { inviteCode } = await groupsApi.regenerateInvite(group.id);
                setGroup({ ...group, inviteCode });
                setNotice(t.linkRegenerated);
              }, t.regenerateFailed)}><RefreshCw size={15} /> {t.newLink}</button>
            </div>
            {notice && <p className="wk-notice" role="status">{notice}</p>}
          </div>

          <div className="wk-panel">
            <label className="timer-field">
              <span>{dict.levels.groupLevel}</span>
              <select className="wk-select" value={group.levelId ?? ""} disabled={!levels.length} onChange={(event) => {
                const levelId = event.target.value || null;
                void act(async () => {
                  await groupsApi.setLevel(group.id, levelId);
                  setGroup({ ...group, levelId });
                }, dict.levels.saveFailed);
              }}>
                <option value="">{dict.levels.noLevel}</option>
                {levels.map((level) => <option key={level.id} value={level.id}>{level.name}</option>)}
              </select>
            </label>
            <p className="wk-panel-hint">{levels.length ? dict.levels.groupLevelHint : dict.levels.noLevelsYet}</p>
          </div>

          <h2 className="wk-section-title">{t.members}</h2>
          {group.members.length ? (
            <ul className="wk-list">
              {group.members.map((member) => (
                <li key={member.id} className="wk-card wk-member">
                  <span className="wk-card-body">
                    <strong>{personName(member)}</strong>
                    <small>{member.username ? `@${member.username} · ` : ""}{t.memberSince(new Date(member.joinedAt).toLocaleDateString(locale))}</small>
                  </span>
                  <button type="button" className="timer-reset wk-small-button" onClick={() => navigate(`/standards/student/${member.id}`, { state: { name: personName(member) } })}>
                    <Gauge size={14} /> {t.standards}
                  </button>
                  <button type="button" className="timer-reset wk-small-button" onClick={() => navigate(`/workouts/new?userId=${member.id}`)}>
                    <Plus size={14} /> {t.plan}
                  </button>
                  <button type="button" className="timer-icon-button" aria-label={t.removeMember(personName(member))} onClick={() => void act(async () => {
                    if (!window.confirm(t.confirmRemoveMember(personName(member)))) return;
                    await groupsApi.removeMember(group.id, member.id);
                    setGroup({ ...group, members: group.members.filter(({ id: memberId }) => memberId !== member.id) });
                  }, t.removeMemberFailed)}>
                    <UserMinus size={15} />
                  </button>
                </li>
              ))}
            </ul>
          ) : <div className="exercise-empty">{t.noMembers}</div>}
        </>
      )}

      <div className="wk-section-head">
        <h2 className="wk-section-title">{t.groupWorkouts}</h2>
        {group.role === "TRAINER" && (
          <button type="button" className="exercise-add-button" onClick={() => navigate(`/workouts/new?groupId=${group.id}`)}>
            <Plus size={16} /> {t.workoutForGroup}
          </button>
        )}
      </div>
      <WorkoutCards workouts={workouts} empty={t.noWorkouts} />

      {group.role === "TRAINER" && (
        <button type="button" className="wk-danger" onClick={() => void act(async () => {
          if (!window.confirm(t.confirmDelete(group.name))) return;
          await groupsApi.delete(group.id);
          navigate("/groups", { replace: true });
        }, t.deleteFailed)}>
          <Trash2 size={15} /> {t.delete}
        </button>
      )}
    </section>
  );
};
