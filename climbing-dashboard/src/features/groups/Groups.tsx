import { useEffect, useState } from "react";
import { ChevronRight, Plus, UsersRound } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { errorMessage } from "../../api/api";
import { groupsApi, personName, type CoachedGroup, type JoinedGroup } from "../../api/groups/service";
import { useAuth } from "../auth/useAuth";
import { pluralize } from "../../utils/pluralize";

const membersLabel = (count: number) => `${count} ${pluralize(count, ["участник", "участника", "участников"])}`;

export const Groups = () => {
  const { user } = useAuth();
  const isTrainer = user?.profileType === "TRAINER";
  const [coached, setCoached] = useState<CoachedGroup[]>([]);
  const [joined, setJoined] = useState<JoinedGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const load = () => groupsApi.list()
    .then(({ coached: own, joined: memberOf }) => { setCoached(own); setJoined(memberOf); })
    .catch((loadError) => setError(errorMessage(loadError, "Не удалось загрузить группы.")))
    .finally(() => setLoading(false));

  useEffect(() => { void load(); }, []);

  const leave = async (group: JoinedGroup) => {
    if (!user || !window.confirm(`Выйти из группы «${group.name}»? Тренировки группы перестанут показываться.`)) return;
    try {
      await groupsApi.removeMember(group.id, user.id);
      setJoined((current) => current.filter(({ id }) => id !== group.id));
    } catch (leaveError) {
      setError(errorMessage(leaveError, "Не удалось выйти из группы."));
    }
  };

  return (
    <section className="exercise-library">
      <header className="exercise-library-header">
        <div>
          <p className="exercise-library-eyebrow">{isTrainer ? "ТРЕНЕР" : "СКАЛОЛАЗ"}</p>
          <h1>Группы</h1>
          <p className="exercise-library-intro">
            {isTrainer
              ? "Создай группу и отправь ученикам ссылку-приглашение."
              : "Группы тренеров, в которых ты состоишь. Чтобы вступить, попроси у тренера ссылку."}
          </p>
        </div>
        {isTrainer && (
          <button type="button" className="exercise-add-button" onClick={() => navigate("/groups/new")}>
            <Plus size={16} aria-hidden="true" /> Новая группа
          </button>
        )}
      </header>

      {error && <p className="timer-form-error" role="alert">{error}</p>}

      {loading ? <div className="exercise-empty">Загружаем группы…</div> : (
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
                <p className="wk-panel-title">Пока нет групп</p>
                <p className="wk-panel-hint">Создай группу, пригласи учеников по ссылке и назначай тренировки всей группе или каждому отдельно.</p>
                <button type="button" className="timer-primary" onClick={() => navigate("/groups/new")}>Создать первую группу</button>
              </div>
            )
          )}

          {(!isTrainer || joined.length > 0) && (
            <>
              {isTrainer && <h2 className="wk-section-title">Я участник</h2>}
              {joined.length ? (
                <ul className="wk-list">
                  {joined.map((group) => (
                    <li key={group.id} className="wk-card">
                      <span className="wk-card-icon"><UsersRound size={18} /></span>
                      <Link className="wk-card-body" to={`/groups/${group.id}`}>
                        <strong>{group.name}</strong>
                        <small>Тренер: {personName(group.trainer)} · {membersLabel(group.memberCount)}</small>
                      </Link>
                      <button type="button" className="timer-reset wk-small-button" onClick={() => void leave(group)}>Выйти</button>
                    </li>
                  ))}
                </ul>
              ) : <div className="exercise-empty">Ты пока не состоишь ни в одной группе.</div>}
            </>
          )}
        </>
      )}
    </section>
  );
};
