import { useEffect, useState } from "react";
import { UsersRound } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { errorMessage } from "../../api/api";
import { groupsApi, personName, type InvitePreview } from "../../api/groups/service";
import { useAuth } from "../auth/useAuth";

export const JoinGroup = () => {
  const { code = "" } = useParams<{ code: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [preview, setPreview] = useState<InvitePreview | null>(null);
  const [error, setError] = useState("");
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    groupsApi.previewInvite(code)
      .then(setPreview)
      .catch((loadError) => setError(errorMessage(loadError, "Не удалось открыть приглашение.")));
  }, [code]);

  const join = async () => {
    try {
      setJoining(true);
      const group = await groupsApi.join(code);
      navigate(`/groups/${group.id}`, { replace: true });
    } catch (joinError) {
      setError(errorMessage(joinError, "Не удалось вступить в группу."));
      setJoining(false);
    }
  };

  return (
    <section className="exercise-library wk-join">
      <div className="wk-panel">
        <span className="wk-card-icon wk-join-icon"><UsersRound size={22} /></span>
        <p className="exercise-library-eyebrow">ПРИГЛАШЕНИЕ В ГРУППУ</p>
        {error ? <p className="timer-form-error" role="alert">{error}</p> : !preview ? <p>Проверяем приглашение…</p> : (
          <>
            <h1 className="wk-join-title">{preview.group.name}</h1>
            <p className="wk-panel-hint">Тренер: {personName(preview.trainer)} · участников: {preview.group.memberCount}</p>
            <p className="wk-panel-hint">В группе ты будешь видеть тренировки, которые назначает тренер. Свои тренировки останутся только у тебя.</p>
            {preview.alreadyMember ? (
              <button type="button" className="timer-primary" onClick={() => navigate(`/groups/${preview.group.id}`, { replace: true })}>Ты уже в группе — открыть</button>
            ) : user?.profileType !== "CLIMBER" ? (
              <p className="timer-form-error">Вступать в группы могут только скалолазы, а у тебя профиль тренера.</p>
            ) : (
              <button type="button" className="timer-primary" disabled={joining} onClick={() => void join()}>
                {joining ? "Вступаем…" : "Вступить в группу"}
              </button>
            )}
          </>
        )}
      </div>
    </section>
  );
};
