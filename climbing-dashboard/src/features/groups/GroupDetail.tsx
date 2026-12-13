import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Copy, Gauge, Pencil, Plus, RefreshCw, Send, Trash2, UserMinus } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { errorMessage } from "../../api/api";
import { groupsApi, inviteLink, personName, telegramInviteLink, type GroupDetail as Group } from "../../api/groups/service";
import { workoutsApi } from "../../api/workouts/service";
import type { WorkoutSummary } from "../../api/workouts/types";
import { WorkoutCards } from "../workouts/WorkoutCards";

export const GroupDetail = () => {
  const { id = "" } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [group, setGroup] = useState<Group | null>(null);
  const [workouts, setWorkouts] = useState<WorkoutSummary[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => Promise.all([groupsApi.get(id), workoutsApi.list({ groupId: id })])
    .then(([detail, list]) => { setGroup(detail); setWorkouts(list); })
    .catch((loadError) => setError(errorMessage(loadError, "Не удалось загрузить группу.")))
    .finally(() => setLoading(false)), [id]);

  useEffect(() => { void load(); }, [load]);

  const act = async (action: () => Promise<unknown>, fallback: string) => {
    try {
      setError("");
      await action();
    } catch (actionError) {
      setError(errorMessage(actionError, fallback));
    }
  };

  if (loading) return <div className="exercise-library"><div className="exercise-empty">Загружаем группу…</div></div>;
  if (!group) {
    return (
      <section className="exercise-library">
        <p className="timer-form-error" role="alert">{error || "Группа не найдена."}</p>
        <button type="button" className="timer-form-back" onClick={() => navigate("/groups")}><ArrowLeft size={16} /> К группам</button>
      </section>
    );
  }

  const link = group.role === "TRAINER" ? inviteLink(group.inviteCode) : "";
  const telegramLink = group.role === "TRAINER" ? telegramInviteLink(group.inviteCode) : "";
  const copyLink = () => act(async () => {
    await navigator.clipboard.writeText(link);
    setNotice("Ссылка скопирована");
  }, "Не получилось скопировать — выдели ссылку и скопируй вручную.");
  const shareLink = () => {
    // В Telegram отправляем ссылку на мини-приложение: из чата она открывается сразу с входом.
    const url = `https://t.me/share/url?url=${encodeURIComponent(telegramLink)}&text=${encodeURIComponent(`Вступай в группу «${group.name}» в Crux`)}`;
    const webApp = window.Telegram?.WebApp;
    if (webApp?.openTelegramLink && webApp.initData) webApp.openTelegramLink(url);
    else window.open(url, "_blank", "noopener");
  };

  return (
    <section className="exercise-library">
      <button type="button" className="timer-form-back" onClick={() => navigate("/groups")}><ArrowLeft size={16} /> К группам</button>
      <header className="exercise-library-header">
        <div>
          <p className="exercise-library-eyebrow">ГРУППА</p>
          <h1 className="wk-title-row">
            {group.name}
            {group.role === "TRAINER" && (
              <button type="button" className="timer-icon-button" aria-label="Переименовать группу" onClick={() => navigate(`/groups/${group.id}/edit`)}>
                <Pencil size={15} />
              </button>
            )}
          </h1>
          <p className="exercise-library-intro">Тренер: {personName(group.trainer)}</p>
        </div>
        <div className="exercise-library-count">
          <strong>{group.role === "TRAINER" ? group.members.length : group.memberCount}</strong><span>участников</span>
        </div>
      </header>

      {error && <p className="timer-form-error" role="alert">{error}</p>}

      {group.role === "TRAINER" && (
        <>
          <div className="wk-panel">
            <p className="wk-panel-title">Ссылка-приглашение</p>
            <p className="wk-panel-hint">Ссылка открывается в любом браузере: скалолаз входит через Telegram или по почте и сам вступает в группу. «Отправить в Telegram» шлёт ссылку, которая сразу открывает мини-приложение. Если ссылка утекла — обнови её, старые перестанут работать.</p>
            <input className="wk-invite" readOnly value={link} onFocus={(event) => event.target.select()} aria-label="Ссылка-приглашение" />
            <div className="wk-actions">
              <button type="button" className="exercise-add-button" onClick={shareLink}><Send size={15} /> Отправить в Telegram</button>
              <button type="button" className="timer-reset wk-small-button" onClick={() => void copyLink()}><Copy size={15} /> Копировать</button>
              <button type="button" className="timer-reset wk-small-button" onClick={() => void act(async () => {
                if (!window.confirm("Старая ссылка перестанет работать. Обновить?")) return;
                const { inviteCode } = await groupsApi.regenerateInvite(group.id);
                setGroup({ ...group, inviteCode });
                setNotice("Ссылка обновлена");
              }, "Не удалось обновить ссылку.")}><RefreshCw size={15} /> Новая ссылка</button>
            </div>
            {notice && <p className="wk-notice" role="status">{notice}</p>}
          </div>

          <h2 className="wk-section-title">Участники</h2>
          {group.members.length ? (
            <ul className="wk-list">
              {group.members.map((member) => (
                <li key={member.id} className="wk-card wk-member">
                  <span className="wk-card-body">
                    <strong>{personName(member)}</strong>
                    <small>{member.username ? `@${member.username} · ` : ""}в группе с {new Date(member.joinedAt).toLocaleDateString("ru-RU")}</small>
                  </span>
                  <button type="button" className="timer-reset wk-small-button" onClick={() => navigate(`/standards/student/${member.id}`, { state: { name: personName(member) } })}>
                    <Gauge size={14} /> Нормативы
                  </button>
                  <button type="button" className="timer-reset wk-small-button" onClick={() => navigate(`/workouts/new?userId=${member.id}`)}>
                    <Plus size={14} /> План
                  </button>
                  <button type="button" className="timer-icon-button" aria-label={`Убрать ${personName(member)} из группы`} onClick={() => void act(async () => {
                    if (!window.confirm(`Убрать ${personName(member)} из группы?`)) return;
                    await groupsApi.removeMember(group.id, member.id);
                    setGroup({ ...group, members: group.members.filter(({ id: memberId }) => memberId !== member.id) });
                  }, "Не удалось убрать участника.")}>
                    <UserMinus size={15} />
                  </button>
                </li>
              ))}
            </ul>
          ) : <div className="exercise-empty">Пока никого. Отправь ссылку-приглашение ученикам.</div>}
        </>
      )}

      <div className="wk-section-head">
        <h2 className="wk-section-title">Тренировки группы</h2>
        {group.role === "TRAINER" && (
          <button type="button" className="exercise-add-button" onClick={() => navigate(`/workouts/new?groupId=${group.id}`)}>
            <Plus size={16} /> Тренировка для группы
          </button>
        )}
      </div>
      <WorkoutCards workouts={workouts} empty="Для группы пока нет тренировок." />

      {group.role === "TRAINER" && (
        <button type="button" className="wk-danger" onClick={() => void act(async () => {
          if (!window.confirm(`Удалить группу «${group.name}»? Тренировки группы тоже удалятся.`)) return;
          await groupsApi.delete(group.id);
          navigate("/groups", { replace: true });
        }, "Не удалось удалить группу.")}>
          <Trash2 size={15} /> Удалить группу
        </button>
      )}
    </section>
  );
};
