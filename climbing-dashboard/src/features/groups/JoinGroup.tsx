import { useEffect, useState } from "react";
import { UsersRound } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { errorMessage } from "../../api/api";
import { groupsApi, personName, type InvitePreview } from "../../api/groups/service";
import { useAuth } from "../auth/useAuth";
import { useT } from "../../i18n/useI18n";

export const JoinGroup = () => {
  const { code = "" } = useParams<{ code: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const t = useT().joinGroup;
  const [preview, setPreview] = useState<InvitePreview | null>(null);
  const [error, setError] = useState("");
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    groupsApi.previewInvite(code)
      .then(setPreview)
      .catch((loadError) => setError(errorMessage(loadError, t.openFailed)));
  }, [code, t]);

  const join = async () => {
    try {
      setJoining(true);
      const group = await groupsApi.join(code);
      navigate(`/groups/${group.id}`, { replace: true });
    } catch (joinError) {
      setError(errorMessage(joinError, t.joinFailed));
      setJoining(false);
    }
  };

  return (
    <section className="exercise-library wk-join">
      <div className="wk-panel">
        <span className="wk-card-icon wk-join-icon"><UsersRound size={22} /></span>
        <p className="exercise-library-eyebrow">{t.eyebrow}</p>
        {error ? <p className="timer-form-error" role="alert">{error}</p> : !preview ? <p>{t.checking}</p> : (
          <>
            <h1 className="wk-join-title">{preview.group.name}</h1>
            <p className="wk-panel-hint">{t.meta(personName(preview.trainer), preview.group.memberCount)}</p>
            <p className="wk-panel-hint">{t.explain}</p>
            {preview.alreadyMember ? (
              <button type="button" className="timer-primary" onClick={() => navigate(`/groups/${preview.group.id}`, { replace: true })}>{t.alreadyMember}</button>
            ) : user?.profileType !== "CLIMBER" ? (
              <p className="timer-form-error">{t.trainerCantJoin}</p>
            ) : (
              <button type="button" className="timer-primary" disabled={joining} onClick={() => void join()}>
                {joining ? t.joining : t.join}
              </button>
            )}
          </>
        )}
      </div>
    </section>
  );
};
