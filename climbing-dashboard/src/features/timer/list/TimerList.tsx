// import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { CirclePlay, Pencil, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { timersApi, type TimerRecord } from "../../../api/timers/service";
import { useT } from "../../../i18n/useI18n";

export const TimerList = () => {
  const navigate = useNavigate();
  const t = useT().timer;
  const tc = useT().common;

  const [timers, setTimers] = useState<TimerRecord[]>([]);
  const [pendingDelete, setPendingDelete] = useState<TimerRecord | null>(null);
  const [isMounted, setIsMounted] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    timersApi.list()
      .then(setTimers)
      .catch(() => setError(t.listLoadFailed))
      .finally(() => setLoading(false));
  }, [t]);

  const openSheet = (timer: TimerRecord) => {
    setPendingDelete(timer);
    setIsMounted(true);
  
    setTimeout(() => {
      setIsVisible(true);
    }, 10);
  }; 

  const closeSheet = () => {
    setIsVisible(false);
  
    setTimeout(() => {
      setIsMounted(false);
      setPendingDelete(null);
    }, 300); // время анимации
  };

  const goToTimerWorkout = (timer: TimerRecord) => {
    navigate(`/timer/workout/${timer.id}`);
  };

  const deleteTimer = async () => {
    if (!pendingDelete) return;
    try {
      await timersApi.delete(pendingDelete.id);
      setTimers((current) => current.filter((timer) => timer.id !== pendingDelete.id));
      closeSheet();
    } catch {
      setError(t.deleteFailed);
      closeSheet();
    }
  };

  return (
    <div className="timer-list-page">
      <header className="timer-list-header">
        <div>
          <p className="timer-eyebrow">{t.listEyebrow}</p>
          <h1 className="timer-list-title">{t.listTitle}</h1>
          <p className="timer-list-subtitle">{t.listSubtitle}</p>
        </div>
        <button
          className="timer-add-button"
          onClick={() => navigate("/timer/add")}
        >
          <Plus size={16} /> {t.add}
        </button>
      </header>

      {loading && <div className="timer-list-empty">{t.listLoading}</div>}
      {error && <p className="timer-form-error" role="alert">{error}</p>}
      {!loading && !error && <div className="timer-list-grid">
        {timers.map((timer) => (
          <article key={timer.id} className="timer-list-card">
            <div className="timer-list-card-head">
              <div>
                <span className="timer-list-label">{t.intervalTimer}</span>
                <h2>{timer.name}</h2>
              </div>
              <div className="timer-list-actions">
                <button 
                  onClick={() => {goToTimerWorkout(timer)}}
                  className="timer-icon-button timer-icon-primary"
                  aria-label={t.startNamed(timer.name ?? "")}>
                  <CirclePlay size={17}/>
                </button>
                <button className="timer-icon-button"
                  aria-label={t.editNamed(timer.name ?? "")}
                  onClick={() => navigate(`/timer/edit/${timer.id}`)}>
                  <Pencil size={16}/>
                </button>
                <button 
                  className="timer-icon-button timer-icon-danger"
                  onClick={() => openSheet(timer)}
                  aria-label={t.deleteNamed(timer.name ?? "")}>
                  <Trash2 size={16}/>
                </button>
              </div>
            </div>
            <div className="timer-list-details">
              <div><span>{t.prep}</span><strong>{t.secondsShort(timer.prep)}</strong></div>
              <div><span>{t.work}</span><strong>{t.secondsShort(timer.work)}</strong></div>
              <div><span>{t.rest}</span><strong>{t.secondsShort(timer.rest)}</strong></div>
              <div><span>{t.betweenSets}</span><strong>{t.secondsShort(timer.restBetweenSets)}</strong></div>
            </div>
            <div className="timer-list-footer">
              <span>{t.cyclesCount(timer.cycles)}</span>
              <span>{t.setsCount(timer.sets)}</span>
            </div>
          </article>
        ))}
      </div>}

      {!loading && !error && timers.length === 0 && (
        <div className="timer-list-empty">{t.empty}</div>
      )}

      {isMounted && (
  <div
    className={`fixed inset-0 flex items-end
    transition-all duration-200 ease-in
    ${isVisible ? "bg-black/40 opacity-100" : "bg-black/0 opacity-0"}`}
    onClick={closeSheet}
  >
    <div
      onClick={(e) => e.stopPropagation()}
      className={`timer-delete-sheet
        transform transition-transform duration-300
        ${isVisible ? "translate-y-0" : "translate-y-full"}
      `}
    >
      <div className="timer-sheet-handle" />

      <div className="timer-sheet-title">
        {t.confirmDelete(pendingDelete?.name ?? "")}
      </div>

      <div className="timer-sheet-actions">
        <button
          onClick={() => void deleteTimer()}
          className="timer-sheet-delete"
        >
          {tc.delete}
        </button>

        <button
          onClick={closeSheet}
          className="timer-sheet-cancel"
        >
          {tc.cancel}
        </button>
      </div>
    </div>
  </div>
)}
    </div>
  );
};
