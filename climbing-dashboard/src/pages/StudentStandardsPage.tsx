import { ArrowLeft } from "lucide-react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { Standards } from "../features/standards/Standards";

/** Тренер смотрит нормативы ученика из своей группы. Имя приходит из карточки участника. */
export const StudentStandardsPage = () => {
  const { userId = "" } = useParams<{ userId: string }>();
  const navigate = useNavigate();
  const name = (useLocation().state as { name?: string } | null)?.name;

  return (
    <section className="exercise-library">
      <button type="button" className="timer-form-back" onClick={() => navigate(-1)}><ArrowLeft size={16} /> Назад</button>
      <header className="exercise-library-header">
        <div>
          <p className="exercise-library-eyebrow">НОРМАТИВЫ УЧЕНИКА</p>
          <h1>{name ?? "Ученик"}</h1>
          <p className="exercise-library-intro">Только просмотр: попытки добавляет и заполняет сам ученик.</p>
        </div>
      </header>
      <Standards key={userId} studentId={userId} />
    </section>
  );
};
