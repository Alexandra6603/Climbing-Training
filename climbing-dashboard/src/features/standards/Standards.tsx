import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { History, ListPlus, Plus, Trash2 } from "lucide-react";
import { standardsApi } from "../../api/standards/service";
import { BottomSheet } from "../../shared/ui/bottomSheet";
import type { CurrentAttemptEdit, Standard, StandardsAttempt } from "../../api/standards/types";
import { isValidDecimal } from "../../shared/functions";
import axios from "axios";
import { useI18n } from "../../i18n/useI18n";
import { HistoryEditor } from "./HistoryEditor";
import { StandardEditor } from "./StandardEditor";
import { staleStandardIds } from "./staleStandards";

const HIDE_STALE_KEY = "standards.hideStale";

const addMonths = (date: Date, months: number): Date => {
  const result = new Date(date);
  const day = result.getDate();

  result.setDate(1);
  result.setMonth(result.getMonth() + months);

  const lastDay = new Date(
    result.getFullYear(),
    result.getMonth() + 1,
    0,
  ).getDate();

  result.setDate(Math.min(day, lastDay));

  return result;
};

type Props = {
  /** Нормативы ученика: тренер только смотрит, без добавления и правки попыток. */
  studentId?: string;
};

export const Standards = ({ studentId }: Props) => {
  const service = standardsApi;
  const { t: dict, locale } = useI18n();
  const t = dict.standards;
  const tc = dict.common;
  const readOnly = Boolean(studentId);
  const inputRef = useRef<HTMLInputElement>(null);

  const [standards, setStandards] = useState<Standard[]>([]);
  const [attempts, setAttempts] = useState<StandardsAttempt[]>([]);
  const [loading, setLoading] = useState(true);
  const [isEditAttemptOpen, setIsEditAttemptOpen] = useState(false);
  const [isCompleteConfirmOpen, setIsCompleteConfirmOpen] = useState(false);
  const [currentAttempt, setCurrentAttempt] = useState<CurrentAttemptEdit | null>(null);
  const [draftAttempt, setDraftAttempt] = useState<StandardsAttempt | null>(null);
  /** Окно прошлых сдач: 'new' — внести несколько, сдача — править её. */
  const [historyTarget, setHistoryTarget] = useState<'new' | StandardsAttempt | null>(null);
  const [historyKey, setHistoryKey] = useState(0);
  /** Окно личного норматива: 'new' — создать, норматив — изменить или удалить. */
  const [standardTarget, setStandardTarget] = useState<'new' | Standard | null>(null);
  const [standardKey, setStandardKey] = useState(0);
  const [hideStale, setHideStale] = useState(() => localStorage.getItem(HIDE_STALE_KEY) === "1");
  const displayedAttempts = draftAttempt ? [draftAttempt, ...attempts] : attempts;

  // Прошлые сдачи, внесённые задним числом, на правило «раз в 3 месяца» и завершение не влияют.
  const latestAttempt = attempts.filter((attempt) => attempt.source !== 'manual').sort(
    (a, b) =>
      new Date(b.date).getTime() - new Date(a.date).getTime(),
  )[0];
  
  const nextAvailableDate = latestAttempt
    ? addMonths(new Date(latestAttempt.date), 3)
    : null;
  
  const canAddAttempt =
    !nextAvailableDate || new Date() >= nextAvailableDate;

  const staleIds = staleStandardIds(standards.map((standard) => standard.id), displayedAttempts);
  const visibleStandards = hideStale ? standards.filter((standard) => !staleIds.has(standard.id)) : standards;
  const canHideStale = attempts.filter((attempt) => attempt.status === 'completed').length >= 3;

  const toggleHideStale = (value: boolean) => {
    setHideStale(value);
    localStorage.setItem(HIDE_STALE_KEY, value ? "1" : "0");
  };

  const openHistory = (target: 'new' | StandardsAttempt) => {
    setHistoryKey((key) => key + 1);
    setHistoryTarget(target);
  };

  const openStandard = (target: 'new' | Standard) => {
    setStandardKey((key) => key + 1);
    setStandardTarget(target);
  };

  const resultsCount = (standardId: string) =>
    attempts.filter((attempt) => attempt.values[standardId] !== undefined).length;

  const onStandardSaved = () => {
    setStandardTarget(null);
    // После удаления норматива пропадают и его результаты — перечитываем обе таблицы.
    Promise.all([service.getStandards(studentId), service.getStandardsAttempts(studentId)])
      .then(([nextStandards, nextAttempts]) => {
        setStandards(nextStandards);
        setAttempts(nextAttempts);
      });
  };

  const onHistorySaved = () => {
    setHistoryTarget(null);
    service.getStandardsAttempts(studentId).then(setAttempts);
  };

  useEffect(() => {
    service.getStandards(studentId).then(setStandards)
      .then(() => service.getStandardsAttempts(studentId))
      .then(setAttempts)
      .finally(() => setLoading(false));
  }, [service, studentId]);

  useEffect(() => {
    if (isEditAttemptOpen) {
      inputRef.current?.focus();
    }
  }, [isEditAttemptOpen]);

  const formatMonthYear = (date: string | Date) =>
    new Intl.DateTimeFormat(locale, {
      month: "2-digit",
      year: "numeric",
    }).format(new Date(date));

    const addAttempt = () => {
      if (!canAddAttempt || draftAttempt) return;
    
      setDraftAttempt({
        id: 'local-draft',
        date: new Date().toISOString(),
        status: 'inProgress',
        source: 'app',
        values: {},
      });
    };



    const removeAttempt = () => {
      if (draftAttempt) {
        setDraftAttempt(null);
        return;
      }
    
      if (!latestAttempt) return;
    
      service.deleteStandardsAttempt()
        .then(() => {
          setAttempts((prev) =>
            prev.filter((attempt) => attempt.id !== latestAttempt.id),
          );
        })
        .catch((error: unknown) => {
          if (
            axios.isAxiosError<{ message?: string }>(error) &&
            error.response?.status === 409
          ) {
            alert(error.response.data.message ?? t.cantDeleteLast);
            return;
          }
    
          if (
            axios.isAxiosError(error) &&
            error.response?.status === 404
          ) {
          alert(t.nothingToDelete);
            return;
          }
    
          alert(t.deleteFailed);
        });
    };
    

  const editAttempt = (attempt: StandardsAttempt, standardId: string,) => {
    if (!readOnly && attempt.source === 'manual') {
      openHistory(attempt);
      return;
    }
    if (!readOnly && attempt.status === 'inProgress') {
      setCurrentAttempt({
        standardId,
        value: attempt.values[standardId]?.toString() ?? '',
        attemptId: attempt.id,
      });
      setIsEditAttemptOpen(true);
    }
  }

  const handleSaveAttempt = (e: ChangeEvent<HTMLInputElement, HTMLInputElement>) => {
    let value = e.target.value;
    if (!currentAttempt) return;

    const unit = standards.find((standard) => standard.id === currentAttempt.standardId)?.unit;
    if (!isValidDecimal(value) || ((unit === 'sec' || unit === 'rep') && /[.,]/.test(value))) {
      return;
    }

    value = value.replace(',', '.');

    setCurrentAttempt({
      ...currentAttempt,
      value,
    });
  }

  const saveStandardAttempt = async () => {
    if (!currentAttempt) return;
  
    const value = Number(currentAttempt.value);
  
    if (
      currentAttempt.value.trim() === '' ||
      !Number.isFinite(value)
    ) {
      alert(t.invalidNumber);
      return;
    }
  
    try {
      const isDraft = currentAttempt.attemptId === 'local-draft';
  
      const savedAttempt = isDraft
        ? await service.createStandardsAttempt(
            currentAttempt.standardId,
            value,
          )
        : await service.saveStandardAttempt(
            currentAttempt.attemptId,
            currentAttempt.standardId,
            value,
          );
  
      if (isDraft) {
        setAttempts((prev) => [savedAttempt, ...prev]);
        setDraftAttempt(null);
      } else {
        setAttempts((prev) =>
          prev.map((attempt) =>
            attempt.id === savedAttempt.id
              ? savedAttempt
              : attempt,
          ),
        );
      }
  
      setIsEditAttemptOpen(false);
      setCurrentAttempt(null);
    } catch (error: unknown) {
      if (
        axios.isAxiosError<{ message?: string }>(error)
      ) {
        alert(
          error.response?.data?.message ??
            t.saveFailed,
        );
        return;
      }
  
      alert(t.unexpected);
    }
  };

  const closeValueEditor = () => {
    setIsEditAttemptOpen(false);
    setCurrentAttempt(null);
  };

  const completeAttempt = async () => {
    if (!latestAttempt || latestAttempt.status !== 'inProgress') return;

    if (Object.keys(latestAttempt.values).length === 0) {
      alert(t.needValue);
      return;
    }

    try {
      const completedAttempt = await service.completeStandardsAttempt(latestAttempt.id);
      setAttempts((prev) => prev.map((attempt) =>
        attempt.id === completedAttempt.id ? completedAttempt : attempt,
      ));
      setIsCompleteConfirmOpen(false);
    } catch (error: unknown) {
      if (axios.isAxiosError<{ message?: string }>(error)) {
        alert(error.response?.data?.message ?? t.completeFailed);
        return;
      }

      alert(t.unexpected);
    }
  };
  
  if (loading) {
    return (
      <div>
        {t.loading}
      </div>
    )
  } else {
    return (
      <div>  
        {readOnly && !attempts.length && <p className="exercise-empty mb-4">{t.studentEmpty}</p>}
        {!readOnly && <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:justify-between sm:items-end">
          {!draftAttempt ? (
            canAddAttempt ? (
              <button
                className="min-h-11 w-full sm:w-auto bg-blue-500 text-white px-4 py-2 rounded-md flex items-center justify-center cursor-pointer"
                onClick={addAttempt}
              >
                <Plus className="w-4 h-4 mr-2" />
                {t.addAttempt}
              </button>
            ) : (
              <p className="text-sm text-gray-500">
                {t.nextAttemptAfter(nextAvailableDate?.toLocaleDateString(locale) ?? "")}
              </p>
            )
          ) : null}

        {(latestAttempt?.status === 'inProgress' || draftAttempt !== null) && (
          <button
            className="min-h-11 w-full sm:w-auto bg-red-500 text-white px-4 py-2 rounded-md flex items-center justify-center cursor-pointer"
            onClick={removeAttempt}
          >
            <Trash2 className="w-4 h-4 mr-2" />
            {t.deleteLast}
          </button>
        )}
        <button
          className="min-h-11 w-full sm:w-auto border px-4 py-2 rounded-md flex items-center justify-center cursor-pointer"
          onClick={() => openHistory('new')}
        >
          <History className="w-4 h-4 mr-2" />
          {t.addHistory}
        </button>
        <button
          className="min-h-11 w-full sm:w-auto border px-4 py-2 rounded-md flex items-center justify-center cursor-pointer"
          onClick={() => openStandard('new')}
        >
          <ListPlus className="w-4 h-4 mr-2" />
          {t.newStandard}
        </button>
        {latestAttempt?.status === 'inProgress' && !draftAttempt && (
          <button
            className="min-h-11 w-full sm:w-auto bg-green-600 text-white px-4 py-2 rounded-md flex items-center justify-center cursor-pointer"
            onClick={() => setIsCompleteConfirmOpen(true)}
          >
            {t.completeAttempt}
          </button>
        )}
        </div>}
        {canHideStale && (
          <label className="mb-3 flex w-fit cursor-pointer items-center gap-2 text-sm">
            <input type="checkbox" role="switch" checked={hideStale} onChange={(event) => toggleHideStale(event.target.checked)} />
            {t.hideStale}
            {hideStale && staleIds.size > 0 && <span className="text-gray-500">· {t.hiddenCount(staleIds.size)}</span>}
          </label>
        )}
        <div className="w-fit max-w-full overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-800" role="region" aria-label={t.tableLabel} tabIndex={0}>
        <table className="w-max border-collapse text-sm">
          <colgroup>
            <col className="w-px" />
            {displayedAttempts.map((attempt) => (
              <col key={attempt.id} className="w-24" />
            ))}
          </colgroup>
          <thead>
            <tr>
              <th className="sticky left-0 z-[1] whitespace-nowrap border border-gray-200 bg-gray-50 p-3 text-left dark:border-gray-800 dark:bg-gray-900"></th>
  
              {displayedAttempts && displayedAttempts.map((attempt) => (
                <th
                  key={attempt.id}
                  className="min-w-24 border border-gray-200 bg-gray-50 p-3 text-center dark:border-gray-800 dark:bg-gray-900"
                >
                  {!readOnly && attempt.source === 'manual' ? (
                    <button type="button" className="cursor-pointer underline decoration-dotted underline-offset-4" onClick={() => openHistory(attempt)} aria-label={t.historyEdit(new Date(attempt.date).toLocaleDateString(locale))}>
                      {formatMonthYear(attempt.date)}
                    </button>
                  ) : (
                    <div>{formatMonthYear(attempt.date)}</div>
                  )}
                  <div className={`mt-1 text-xs font-normal ${attempt.status === 'inProgress' ? 'text-amber-600' : 'text-gray-500'}`}>
                    {attempt.source === 'manual' ? t.fromHistory : attempt.status === 'inProgress' ? t.inProgress : t.completed}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
  
          <tbody>
            {visibleStandards.map((standard) => (
              <tr key={standard.id}>
                <th scope="row" className="sticky left-0 z-[1] whitespace-nowrap border border-gray-200 bg-white p-3 text-left font-semibold dark:border-gray-800 dark:bg-gray-950">
                  {standard.own && !readOnly ? (
                    <button type="button" className="cursor-pointer text-left font-semibold underline decoration-dotted underline-offset-4" onClick={() => openStandard(standard)} aria-label={t.editStandard(standard.name)}>
                      {standard.name}, {dict.dashboard.units[standard.unit] ?? standard.unit}
                    </button>
                  ) : (
                    <>{standard.name}, {dict.dashboard.units[standard.unit] ?? standard.unit}</>
                  )}
                  {standard.own && <div className="text-xs font-normal text-gray-500">{readOnly ? t.studentOwnStandard : t.ownStandard}</div>}
                </th>
  
                {displayedAttempts && displayedAttempts.map((attempt) => (
                  <td
                    key={attempt.id}
                    className={`min-w-24 border border-gray-200 p-3 text-center dark:border-gray-800 ${!readOnly && (attempt.status === 'inProgress' || attempt.source === 'manual') ? 'cursor-pointer hover:bg-blue-50 dark:hover:bg-gray-900' : ''}`}
                    onClick={() => {editAttempt(attempt, standard.id)}}
                    aria-label={`${standard.name}: ${attempt.values[standard.id] ?? t.noValue}, ${readOnly ? (attempt.status === 'inProgress' ? t.inProgressLower : t.completedLower) : attempt.status === 'inProgress' || attempt.source === 'manual' ? t.editValue : t.completedLower}`}
                    tabIndex={!readOnly && (attempt.status === 'inProgress' || attempt.source === 'manual') ? 0 : undefined}
                    onKeyDown={(event) => {
                      if (!readOnly && (attempt.status === 'inProgress' || attempt.source === 'manual') && (event.key === 'Enter' || event.key === ' ')) {
                        event.preventDefault();
                        editAttempt(attempt, standard.id);
                      }
                    }}
                  >
                    {attempt.values[standard.id] === undefined ? "-" : Number(attempt.values[standard.id]).toLocaleString(locale, { maximumFractionDigits: 3 })}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        </div>
        <BottomSheet isOpen={isEditAttemptOpen} onClose={closeValueEditor} title={standards.find((standard) => standard.id === currentAttempt?.standardId)?.name ?? ''}>
          <div className="flex flex-col gap-2">
            <input 
              type="text"
              inputMode={['sec', 'rep'].includes(standards.find((standard) => standard.id === currentAttempt?.standardId)?.unit ?? '') ? 'numeric' : 'decimal'}
              placeholder={t.value} 
              className="border p-2 rounded" 
              ref={inputRef}
              value={currentAttempt?.value ?? ""}
              onChange={(e) => handleSaveAttempt(e)}/>
            <button 
              className="bg-blue-500 text-white px-4 py-2 rounded-md flex items-center justify-center cursor-pointer" 
              onClick={saveStandardAttempt}>
              {tc.save}
            </button>
          </div>
        </BottomSheet>
        <BottomSheet
          isOpen={standardTarget !== null}
          onClose={() => setStandardTarget(null)}
          title={standardTarget && standardTarget !== 'new' ? t.editStandardTitle : t.newStandard}
        >
          {standardTarget !== null && (
            <StandardEditor
              key={standardKey}
              standard={standardTarget === 'new' ? undefined : standardTarget}
              resultsCount={standardTarget === 'new' ? 0 : resultsCount(standardTarget.id)}
              onSaved={onStandardSaved}
            />
          )}
        </BottomSheet>
        <BottomSheet
          isOpen={historyTarget !== null}
          onClose={() => setHistoryTarget(null)}
          title={historyTarget && historyTarget !== 'new' ? t.historyEditTitle : t.addHistory}
        >
          {historyTarget !== null && (
            <HistoryEditor
              key={historyKey}
              standards={standards}
              attempt={historyTarget === 'new' ? undefined : historyTarget}
              onSaved={onHistorySaved}
            />
          )}
        </BottomSheet>
        <BottomSheet
          isOpen={isCompleteConfirmOpen}
          onClose={() => setIsCompleteConfirmOpen(false)}
          title={t.confirmComplete}
        >
          <p className="text-sm text-gray-600">
            {t.confirmCompleteHint}
          </p>
          <div className="flex gap-2">
            <button
              className="border px-4 py-2 rounded-md flex-1 cursor-pointer"
              onClick={() => setIsCompleteConfirmOpen(false)}
            >
              {tc.cancel}
            </button>
            <button
              className="bg-green-600 text-white px-4 py-2 rounded-md flex-1 cursor-pointer"
              onClick={completeAttempt}
            >
              {t.complete}
            </button>
          </div>
        </BottomSheet>
      </div>
    );
  }

};
