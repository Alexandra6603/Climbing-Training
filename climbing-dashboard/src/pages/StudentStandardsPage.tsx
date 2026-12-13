import { ArrowLeft } from "lucide-react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { Standards } from "../features/standards/Standards";
import { useT } from "../i18n/useI18n";

/** Тренер смотрит нормативы ученика из своей группы. Имя приходит из карточки участника. */
export const StudentStandardsPage = () => {
  const { userId = "" } = useParams<{ userId: string }>();
  const navigate = useNavigate();
  const t = useT();
  const name = (useLocation().state as { name?: string } | null)?.name;

  return (
    <section className="exercise-library">
      <button type="button" className="timer-form-back" onClick={() => navigate(-1)}><ArrowLeft size={16} /> {t.common.back}</button>
      <header className="exercise-library-header">
        <div>
          <p className="exercise-library-eyebrow">{t.standards.studentEyebrow}</p>
          <h1>{name ?? t.standards.student}</h1>
          <p className="exercise-library-intro">{t.standards.studentReadonly}</p>
        </div>
      </header>
      <Standards key={userId} studentId={userId} />
    </section>
  );
};
