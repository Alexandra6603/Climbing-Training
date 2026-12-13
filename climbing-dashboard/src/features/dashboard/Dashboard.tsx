import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ChevronDown, ClipboardList, Dumbbell, Play, Plus, Scale, Timer as TimerIcon, TrendingDown, TrendingUp, UsersRound } from "lucide-react";
import { groupsApi, type CoachedGroup } from "../../api/groups/service";
import { useAuth } from "../auth/useAuth";
import { standardsApi } from "../../api/standards/service";
import { timersApi, type TimerRecord } from "../../api/timers/service";
import { exercisesApi, type Exercise } from "../../api/exercises/service";
import type { Standard, StandardsAttempt } from "../../api/standards/types";
import { useI18n } from "../../i18n/useI18n";
import { getT } from "../../i18n/dictionaries";
import { getLocale } from "../../i18n/language";

// Для этих нормативов меньше — лучше (у остальных лучше, когда больше)
const LOWER_IS_BETTER = new Set(["shoulderMob"]);

const BALANCE_PAIRS = [
  { key: "balanceFingers", left: "deadHangLeft", right: "deadHangRight" },
  { key: "balancePinch", left: "pinchLeft", right: "pinchRight" },
] as const;

const isImproved = (id: string, delta: number) => (LOWER_IS_BETTER.has(id) ? delta < 0 : delta > 0);

const QUICK_TIMERS = 3;
const WEIGHT_EXERCISES = 4;

const fmt = (value: number) => value.toLocaleString(getLocale(), { maximumFractionDigits: 1 });
const fmtDate = (date: Date) => date.toLocaleDateString(getLocale(), { day: "numeric", month: "long" });
const byDateDesc = (a: StandardsAttempt, b: StandardsAttempt) => new Date(b.date).getTime() - new Date(a.date).getTime();
const num = (value: number | string | undefined) => (value === undefined || value === "" ? undefined : Number(value));

const timerDuration = (t: TimerRecord) =>
  t.prep + t.sets * (t.cycles * t.work + (t.cycles - 1) * t.rest) + (t.sets - 1) * t.restBetweenSets;

const fmtDuration = (seconds: number) => {
  const minutes = Math.round(seconds / 60);
  const t = getT().dashboard;
  return minutes < 1 ? t.durationSeconds(seconds) : t.durationMinutes(minutes);
};

export const Dashboard = () => {
  const { user } = useAuth();
  const { t: dict } = useI18n();
  const t = dict.dashboard;
  const [standards, setStandards] = useState<Standard[]>([]);
  const [attempts, setAttempts] = useState<StandardsAttempt[]>([]);
  const [timers, setTimers] = useState<TimerRecord[]>([]);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [groups, setGroups] = useState<CoachedGroup[]>([]);
  const isTrainer = user?.profileType === "TRAINER";
  const [loading, setLoading] = useState(true);
  const [standardsOpen, setStandardsOpen] = useState(false);

  useEffect(() => {
    Promise.allSettled([
      standardsApi.getStandards().then(setStandards),
      standardsApi.getStandardsAttempts().then(setAttempts),
      timersApi.list().then(setTimers),
      exercisesApi.list().then(setExercises),
      isTrainer ? groupsApi.list().then(({ coached }) => setGroups(coached)) : Promise.resolve(),
    ]).finally(() => setLoading(false));
  }, [isTrainer]);

  const completed = useMemo(() => attempts.filter((a) => a.status === "completed").sort(byDateDesc), [attempts]);
  const latest = completed[0];
  const previous = completed[1];

  const weightExercises = exercises.filter((e) => e.loadPercent !== null).slice(0, WEIGHT_EXERCISES);
  const standardsWithValues = standards.filter((s) => num(latest?.values[s.id]) !== undefined);
  const improvedCount = standardsWithValues.filter((s) => {
    const value = num(latest?.values[s.id]);
    const prev = num(previous?.values[s.id]);
    return value !== undefined && prev !== undefined && isImproved(s.id, value - prev);
  }).length;

  if (loading) {
    return <div className="dash-empty">{t.loading}</div>;
  }

  return (
    <div className="dash">
      <header className="dash-header">
        <p className="dash-eyebrow">{t.eyebrow}</p>
        <h1>{t.hello(user?.firstName ?? "")}</h1>
      </header>

      {isTrainer && (
        <section className="dash-section">
          <SectionHead icon={<UsersRound size={20} />} title={t.myGroups} link="/groups" linkLabel={t.allGroups} />
          <div className="dash-timers">
            {groups.slice(0, QUICK_TIMERS - 1).map((group) => (
              <Link key={group.id} to={`/groups/${group.id}`} className="dash-timer">
                <span className="dash-timer-play"><UsersRound size={20} /></span>
                <span className="dash-timer-body">
                  <strong>{group.name}</strong>
                  <span>{dict.groups.membersCount(group.memberCount)}</span>
                </span>
              </Link>
            ))}
            <Link to="/groups/new" className="dash-timer dash-group-new">
              <span className="dash-timer-play"><Plus size={22} /></span>
              <span className="dash-timer-body">
                <strong>{t.newGroup}</strong>
                <span>{t.inviteStudents}</span>
              </span>
            </Link>
          </div>
        </section>
      )}

      <section className="dash-section">
        <SectionHead icon={<TimerIcon size={20} />} title={t.quickStart} link="/timer/list" linkLabel={t.allTimers} />
        {timers.length ? (
          <div className="dash-timers">
            {timers.slice(0, QUICK_TIMERS).map((timer) => (
              <Link key={timer.id} to={`/timer/workout/${timer.id}`} className="dash-timer">
                <span className="dash-timer-play"><Play size={22} fill="currentColor" /></span>
                <span className="dash-timer-body">
                  <strong>{timer.name}</strong>
                  <span>
                    {t.timerLine(timer.work, timer.rest, timer.cycles, dict.timer.setsCount(timer.sets))}
                  </span>
                </span>
                <span className="dash-timer-time">{fmtDuration(timerDuration(timer))}</span>
              </Link>
            ))}
          </div>
        ) : (
          <EmptyCta text={t.noTimers} to="/timer/add" label={t.createTimer} />
        )}
      </section>

      <section className="dash-section">
        <SectionHead icon={<Dumbbell size={20} />} title={t.workingWeights} link="/exercises" linkLabel={t.allExercises} />
        {!latest ? (
          <EmptyCta text={t.needAttempt} to="/standards" label={t.toStandards} />
        ) : weightExercises.length ? (
          <>
            <p className="dash-hint">{t.byAttempt(fmtDate(new Date(latest.date)))}</p>
            <ul className="dash-weights">
              {weightExercises.map((exercise) => {
                const calc = (id: string | null) => {
                  const base = id ? num(latest.values[id]) : undefined;
                  return base === undefined ? "—" : t.weight(fmt((base * exercise.loadPercent!) / 100));
                };
                return (
                  <li key={exercise.id} className="dash-weight">
                    <div className="dash-weight-name">
                      <strong>{exercise.name}</strong>
                      {exercise.workSeconds !== null && exercise.cycles !== null && (
                        <span>{t.timedLine(exercise.workSeconds ?? 0, exercise.cycles ?? 0)}{exercise.sets ? ` × ${exercise.sets}` : ""}</span>
                      )}
                    </div>
                    <div className="dash-weight-values">
                      <span><small>{t.leftShort}</small>{calc(exercise.loadStandardLeft)}</span>
                      <span><small>{t.rightShort}</small>{calc(exercise.loadStandardRight)}</span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        ) : (
          <div className="dash-empty">{t.noLoadExercises}</div>
        )}
      </section>

      {latest && (
        <section className="dash-section">
          <SectionHead icon={<Scale size={20} />} title={t.handBalance} />
          <div className="dash-balance">
            {BALANCE_PAIRS.map(({ key, left, right }) => {
              const label = t[key];
              const l = num(latest.values[left]);
              const r = num(latest.values[right]);
              if (l === undefined || r === undefined || !l || !r) return null;
              const max = Math.max(l, r);
              const diff = Math.round((Math.abs(l - r) / max) * 100);
              const weaker = l < r ? "left" : "right";
              return (
                <div key={label} className="dash-balance-card">
                  <div className="dash-balance-head">
                    <strong>{label}</strong>
                    <span className={diff >= 10 ? "is-warn" : "is-ok"}>
                      {diff < 3 ? t.even : t.weaker(weaker, diff)}
                    </span>
                  </div>
                  <BalanceBar side={t.leftShort} value={l} max={max} />
                  <BalanceBar side={t.rightShort} value={r} max={max} />
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section className="dash-section">
        <SectionHead icon={<ClipboardList size={20} />} title={t.standards} link="/standards" linkLabel={t.allAttempts} />
        {standardsWithValues.length ? (
          <>
          <button
            type="button"
            className="dash-collapse"
            aria-expanded={standardsOpen}
            aria-controls="dash-standards"
            onClick={() => setStandardsOpen((open) => !open)}
          >
            <span>
              {t.standardsCount(standardsWithValues.length)}
              {previous && <> · <b>{improvedCount}</b> {t.improved}</>}
            </span>
            <strong>{standardsOpen ? t.collapse : t.expand} <ChevronDown size={18} className={standardsOpen ? "is-open" : ""} /></strong>
          </button>
          {standardsOpen && <div id="dash-standards" className="dash-standards">
            {standardsWithValues.map((standard) => {
              const value = num(latest!.values[standard.id])!;
              const prev = num(previous?.values[standard.id]);
              const delta = prev === undefined ? undefined : value - prev;
              const improved = delta !== undefined && isImproved(standard.id, delta);
              const tone = !delta ? "neutral" : improved ? "up" : "down";
              return (
                <div key={standard.id} className="dash-standard">
                  <span className="dash-standard-name">{standard.name}</span>
                  <span className="dash-standard-value">
                    {fmt(value)} <small>{t.units[standard.unit] ?? standard.unit}</small>
                  </span>
                  {delta !== undefined && (
                    <span className={`dash-delta is-${tone}`}>
                      {!!delta && delta > 0 && <TrendingUp size={14} />}
                      {!!delta && delta < 0 && <TrendingDown size={14} />}
                      {delta === 0 ? t.noChange : `${delta > 0 ? "+" : "−"}${fmt(Math.abs(delta))}`}
                    </span>
                  )}
                </div>
              );
            })}
          </div>}
          </>
        ) : (
          <EmptyCta text={t.noAttempts} to="/standards" label={t.firstAttempt} />
        )}
      </section>
    </div>
  );
};

const SectionHead = ({ icon, title, link, linkLabel }: { icon: ReactNode; title: string; link?: string; linkLabel?: string }) => (
  <div className="dash-section-head">
    <span className="dash-section-icon">{icon}</span>
    <h2>{title}</h2>
    {link && <Link to={link} className="dash-section-link">{linkLabel} <ArrowRight size={14} /></Link>}
  </div>
);

const BalanceBar = ({ side, value, max }: { side: string; value: number; max: number }) => (
  <div className="dash-bar">
    <small>{side}</small>
    <span className="dash-bar-track"><span style={{ width: `${(value / max) * 100}%` }} /></span>
    <span className="dash-bar-value">{getT().dashboard.weight(fmt(value))}</span>
  </div>
);

const EmptyCta = ({ text, to, label }: { text: string; to: string; label: string }) => (
  <div className="dash-empty">
    {text} <Link to={to}>{label}</Link>
  </div>
);
