import { useCallback, useEffect, useState } from "react";
import { ChevronRight, Plus, UsersRound } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { errorMessage } from "../../api/api";
import { groupsApi, personName, type CoachedGroup, type JoinedGroup } from "../../api/groups/service";
import { useAuth } from "../auth/useAuth";
import { useT } from "../../i18n/useI18n";
import { LevelsPanel } from "../levels/LevelsPanel";
import { useLevels } from "../levels/useLevels";


export const Groups = () => {
  const { user } = useAuth();
  const isTrainer = user?.profileType === "TRAINER";
  const [coached, setCoached] = useState<CoachedGroup[]>([]);
  const [joined, setJoined] = useState<JoinedGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const dict = useT();
  const t = dict.groups;
  const membersLabel = t.membersCount;
  const [levels, setLevels] = useLevels(isTrainer);

  const load = useCallback(() => groupsApi.list()
    .then(({ coached: own, joined: memberOf }) => { setCoached(own); setJoined(memberOf); })
    .catch((loadError) => setError(errorMessage(loadError, t.loadListFailed)))
    .finally(() => setLoading(false)), [t]);

  useEffect(() => { void load(); }, [load]);

  const leave = async (group: JoinedGroup) => {
    if (!user || !window.confirm(t.confirmLeave(group.name))) return;
    try {
      await groupsApi.removeMember(group.id, user.id);
      setJoined((current) => current.filter(({ id }) => id !== group.id));
    } catch (leaveError) {
      setError(errorMessage(leaveError, t.leaveFailed));
    }
  };

  return (
    <section className="exercise-library">
      <header className="exercise-library-header">
        <div>
          <p className="exercise-library-eyebrow">{isTrainer ? t.eyebrowTrainer : t.eyebrowClimber}</p>
          <h1>{t.title}</h1>
          <p className="exercise-library-intro">
            {isTrainer
              ? t.introTrainer
              : t.introClimber}
          </p>
        </div>
        {isTrainer && (
          <button type="button" className="exercise-add-button" onClick={() => navigate("/groups/new")}>
            <Plus size={16} aria-hidden="true" /> {t.newGroup}
          </button>
        )}
      </header>

      {error && <p className="timer-form-error" role="alert">{error}</p>}

      {loading ? <div className="exercise-empty">{t.loadingList}</div> : (
        <>
          {isTrainer && (
            coached.length ? (
              <ul className="wk-list">
                {coached.map((group) => (
                  <li key={group.id}>
                    <Link className="wk-card wk-card-link" to={`/groups/${group.id}`}>
                      <span className="wk-card-icon"><UsersRound size={18} /></span>
                      <span className="wk-card-body">
                        <strong>{group.name}</strong>
                        <small>{membersLabel(group.memberCount)}{group.members.length ? ` · ${group.members.slice(0, 3).map(personName).join(", ")}${group.memberCount > 3 ? "…" : ""}` : ""}</small>
                      </span>
                      <ChevronRight size={18} className="wk-card-arrow" />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="wk-panel wk-empty-cta">
                <span className="wk-card-icon"><UsersRound size={20} /></span>
                <p className="wk-panel-title">{t.noGroups}</p>
                <p className="wk-panel-hint">{t.noGroupsHint}</p>
                <button type="button" className="timer-primary" onClick={() => navigate("/groups/new")}>{t.createFirst}</button>
              </div>
            )
          )}

          {isTrainer && (
            <>
              <h2 className="wk-section-title">{dict.levels.title}</h2>
              <LevelsPanel levels={levels} onChange={setLevels} />
            </>
          )}

          {(!isTrainer || joined.length > 0) && (
            <>
              {isTrainer && <h2 className="wk-section-title">{t.memberOf}</h2>}
              {joined.length ? (
                <ul className="wk-list">
                  {joined.map((group) => (
                    <li key={group.id} className="wk-card">
                      <span className="wk-card-icon"><UsersRound size={18} /></span>
                      <Link className="wk-card-body" to={`/groups/${group.id}`}>
                        <strong>{group.name}</strong>
                        <small>{t.trainerMeta(personName(group.trainer), membersLabel(group.memberCount))}</small>
                      </Link>
                      <button type="button" className="timer-reset wk-small-button" onClick={() => void leave(group)}>{t.leave}</button>
                    </li>
                  ))}
                </ul>
              ) : <div className="exercise-empty">{t.notMember}</div>}
            </>
          )}
        </>
      )}
    </section>
  );
};
