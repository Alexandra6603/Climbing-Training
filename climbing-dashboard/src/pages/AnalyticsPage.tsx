import { useEffect, useState, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Mail } from 'lucide-react';
import { api, errorMessage } from '../api/api';
import { useAuth } from '../features/auth/useAuth';
import { useI18n, useT } from '../i18n/useI18n';
import { getT } from '../i18n/dictionaries';
import { getLocale } from '../i18n/language';

type Summary = {
  period: { days: number; timeZone: string; includeAdmins: boolean };
  totals: { opens: number; views: number; users: number };
  active: { day: number; week: number; month: number };
  daily: { day: string; opens: number; views: number; users: number }[];
  hours: { hour: number; opens: number }[];
  pages: { path: string; views: number; users: number }[];
  platforms: { platform: string; opens: number }[];
  people: {
    id: string; name: string; username: string | null; profileType: string | null;
    opens: number; views: number; activeDays: number; lastSeen: string;
  }[];
  users: { total: number; new: number; trainers: number; climbers: number };
  content: { workouts: number; exercises: number; groups: number; standards: number };
};

type MailStatus = { configured: boolean; problems: string[]; from: string | null; appUrl: string; production: boolean };

const PERIOD_DAYS = [1, 7, 30, 90];

const timeAgo = (iso: string) => {
  const t = getT().analytics;
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return t.justNow;
  if (minutes < 60) return t.minutesAgo(minutes);
  const hours = Math.round(minutes / 60);
  if (hours < 24) return t.hoursAgo(hours);
  return t.daysAgo(Math.round(hours / 24));
};

const shortDay = (day: string) =>
  new Date(`${day}T12:00:00`).toLocaleDateString(getLocale(), { day: 'numeric', month: 'short' });

/** Аналитика приложения. Только для администратора — бэкенд тоже не отдаст данные никому другому. */
export const AnalyticsPage = () => {
  const { user } = useAuth();
  const { t: dict } = useI18n();
  const t = dict.analytics;
  const [days, setDays] = useState(30);
  const [includeAdmins, setIncludeAdmins] = useState(false);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState('');
  const isAdmin = Boolean(user?.isAdmin);

  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    api.get<Summary>('/admin/analytics', { params: { days, tz, includeAdmins } })
      .then(({ data }) => { if (!cancelled) { setSummary(data); setError(''); } })
      .catch((loadError) => { if (!cancelled) setError(errorMessage(loadError, t.loadFailed)); });
    return () => { cancelled = true; };
  }, [days, includeAdmins, isAdmin, t]);

  if (!isAdmin) return <Navigate to="/settings" replace />;

  return (
    <section className="timer-form-page profile-page analytics-page">
      <p className="timer-eyebrow">{dict.settings.eyebrow}</p>
      <h1 className="timer-form-title">{t.title}</h1>
      <p className="profile-muted">{t.hint}</p>

      <div className="an-filters">
        <div className="an-segmented" role="group" aria-label={t.period}>
          {PERIOD_DAYS.map((period) => (
            <button key={period} type="button" aria-pressed={days === period}
              className={days === period ? 'is-active' : ''} onClick={() => setDays(period)}>
              {t.periods[period]}
            </button>
          ))}
        </div>
        <label className="an-check">
          <input type="checkbox" checked={includeAdmins} onChange={(e) => setIncludeAdmins(e.target.checked)} />
          {t.includeMine}
        </label>
      </div>

      {error && <p className="timer-form-error" role="alert">{error}</p>}
      {!summary && !error && <p className="profile-muted">{dict.common.loading}</p>}
      {summary && <SummaryView summary={summary} />}

      <MailCheck />
    </section>
  );
};

const Tile = ({ value, label, hint }: { value: number; label: string; hint?: string }) => (
  <div className="an-tile">
    <strong>{value.toLocaleString(getLocale())}</strong>
    <span>{label}</span>
    {hint && <small>{hint}</small>}
  </div>
);

const SummaryView = ({ summary }: { summary: Summary }) => {
  const { totals, active, users, content } = summary;
  const t = useT().analytics;
  const opensPerUser = totals.users ? (totals.opens / totals.users).toLocaleString(getLocale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : '0';
  const platformTotal = summary.platforms.reduce((sum, row) => sum + row.opens, 0);

  return (
    <>
      <h3 className="profile-section-title">{t.forPeriod}</h3>
      <div className="an-tiles">
        <Tile value={totals.opens} label={t.opens} hint={t.perPerson(opensPerUser)} />
        <Tile value={totals.users} label={t.activeUsers} />
        <Tile value={totals.views} label={t.views} />
        <Tile value={users.new} label={t.newUsers} hint={t.usersBreakdown(users.total, users.trainers, users.climbers)} />
      </div>

      <h3 className="profile-section-title">{t.activeTitle}</h3>
      <div className="an-tiles an-tiles-3">
        <Tile value={active.day} label={t.perDay} />
        <Tile value={active.week} label={t.per7} />
        <Tile value={active.month} label={t.per30} />
      </div>

      {summary.daily.length > 1 && (
        <>
          <h3 className="profile-section-title">{t.opensByDay}</h3>
          <BarChart
            label={t.opensByDayLabel}
            bars={summary.daily.map((row) => ({
              key: row.day,
              value: row.opens,
              axis: shortDay(row.day),
              tooltip: `${shortDay(row.day)}: ${t.opensCount(row.opens)}, ${t.peopleCount(row.users)}`,
            }))}
          />
        </>
      )}

      <h3 className="profile-section-title">{t.byHour}</h3>
      <BarChart
        label={t.byHourLabel}
        bars={summary.hours.map((row) => ({
          key: String(row.hour),
          value: row.opens,
          axis: `${row.hour}:00`,
          tooltip: `${row.hour}:00–${row.hour}:59: ${t.opensCount(row.opens)}`,
        }))}
      />

      <h3 className="profile-section-title">{t.whatTheyView}</h3>
      {summary.pages.length === 0 ? <p className="profile-muted">{t.noViews}</p> : (
        <table className="an-table">
          <thead><tr><th>{t.screen}</th><th>{t.viewsColumn}</th><th>{t.peopleColumn}</th></tr></thead>
          <tbody>
            {summary.pages.map((row) => (
              <tr key={row.path}>
                <td>{t.screens[row.path] ?? row.path}<small>{row.path}</small></td>
                <td>{row.views}</td>
                <td>{row.users}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <h3 className="profile-section-title">{t.whoVisited}</h3>
      {summary.people.length === 0 ? <p className="profile-muted">{t.nobody}</p> : (
        <table className="an-table">
          <thead><tr><th>{t.person}</th><th>{t.opensColumn}</th><th>{t.daysColumn}</th><th>{t.lastSeen}</th></tr></thead>
          <tbody>
            {summary.people.map((person) => (
              <tr key={person.id}>
                <td>
                  {person.name}
                  <small>{[person.username && `@${person.username}`, person.profileType && t.roles[person.profileType]].filter(Boolean).join(' · ')}</small>
                </td>
                <td>{person.opens}</td>
                <td>{person.activeDays}</td>
                <td className="an-nowrap">{timeAgo(person.lastSeen)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <h3 className="profile-section-title">{t.whereFrom}</h3>
      {platformTotal === 0 ? <p className="profile-muted">{t.noData}</p> : (
        <div className="an-split">
          {summary.platforms.map((row) => (
            <div key={row.platform} className="an-split-row">
              <span>{t.platforms[row.platform] ?? row.platform}</span>
              <span className="an-split-track"><span style={{ width: `${(row.opens / platformTotal) * 100}%` }} /></span>
              <strong>{Math.round((row.opens / platformTotal) * 100)}%</strong>
            </div>
          ))}
        </div>
      )}

      <h3 className="profile-section-title">{t.created}</h3>
      <div className="an-tiles">
        <Tile value={content.workouts} label={t.workouts} />
        <Tile value={content.exercises} label={t.ownExercises} />
        <Tile value={content.groups} label={t.groups} />
        <Tile value={content.standards} label={t.standardsTaken} />
      </div>
    </>
  );
};

type Bar = { key: string; value: number; axis: string; tooltip: string };

/** Столбики одной серии: высота — значение, подпись и точное число — во всплывашке при наведении или касании. */
const BarChart = ({ bars, label }: { bars: Bar[]; label: string }) => {
  const [active, setActive] = useState<string | null>(null);
  const t = useT().analytics;
  const max = Math.max(1, ...bars.map((bar) => bar.value));
  const current = bars.find((bar) => bar.key === active);
  // Подписей на оси не больше ~6, чтобы не слипались.
  const step = Math.ceil(bars.length / 6);
  const total = bars.reduce((sum, bar) => sum + bar.value, 0);

  return (
    <figure className="an-chart" aria-label={label}>
      <div className="an-chart-readout" aria-live="polite">
        {current ? current.tooltip : t.chartTotal(total)}
      </div>
      <div className="an-bars" onMouseLeave={() => setActive(null)}>
        {bars.map((bar) => (
          <button key={bar.key} type="button" className={`an-bar${bar.key === active ? ' is-active' : ''}`}
            aria-label={bar.tooltip} title={bar.tooltip}
            onMouseEnter={() => setActive(bar.key)} onFocus={() => setActive(bar.key)} onClick={() => setActive(bar.key)}>
            <span style={{ height: bar.value ? `${Math.max(3, (bar.value / max) * 100)}%` : 0 }} />
          </button>
        ))}
      </div>
      <div className="an-axis" aria-hidden="true">
        {bars.map((bar, index) => <span key={bar.key}>{index % step === 0 ? bar.axis : ''}</span>)}
      </div>
    </figure>
  );
};

const MailCheck = () => {
  const [status, setStatus] = useState<MailStatus | null>(null);
  const t = useT().analytics;
  const [to, setTo] = useState('');
  const [state, setState] = useState<{ sending?: boolean; message?: string; error?: string }>({});

  useEffect(() => {
    api.get<MailStatus>('/admin/mail').then(({ data }) => setStatus(data)).catch(() => undefined);
  }, []);

  const send = async (event: FormEvent) => {
    event.preventDefault();
    setState({ sending: true });
    try {
      await api.post('/admin/mail/test', { to });
      setState({ message: t.mailSent(to) });
    } catch (error) {
      setState({ error: errorMessage(error, t.mailFailed) });
    }
  };

  if (!status) return null;

  return (
    <>
      <h2 className="settings-section-title an-mail-title">{t.mail}</h2>
      <div className="wk-card">
        <span className="wk-card-icon"><Mail size={16} /></span>
        <span className="wk-card-body">
          <strong>{status.configured ? t.configured : t.notConfigured}</strong>
          <small>{t.sender(status.from ?? '—', status.appUrl)}</small>
        </span>
        {status.configured
          ? <CheckCircle2 size={18} className="profile-ok" aria-label={t.configured} />
          : <AlertTriangle size={18} className="an-warn" aria-label={t.hasProblems} />}
      </div>
      {status.problems.length > 0 && (
        <ul className="an-problems">
          {status.problems.map((problem) => <li key={problem}>{problem}</li>)}
          {!status.production && <li>{t.notProduction}</li>}
        </ul>
      )}
      <form className="timer-form profile-form an-mail-form" onSubmit={send}>
        <label className="timer-field">
          <span>{t.testMail}</span>
          <input type="email" value={to} onChange={(e) => setTo(e.target.value)} placeholder={t.whereTo} autoComplete="email" required />
        </label>
        {state.message && <p className="profile-note" role="status">{state.message}</p>}
        {state.error && <p className="timer-form-error" role="alert">{state.error}</p>}
        <button type="submit" className="timer-primary" disabled={state.sending}>{state.sending ? t.sending : t.send}</button>
      </form>
    </>
  );
};
