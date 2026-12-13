import { useEffect, useState, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Mail } from 'lucide-react';
import { api, errorMessage } from '../api/api';
import { useAuth } from '../features/auth/useAuth';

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

const PERIODS = [
  { days: 1, label: 'Сутки' },
  { days: 7, label: '7 дней' },
  { days: 30, label: '30 дней' },
  { days: 90, label: '90 дней' },
];

/** Шаблон пути → понятное название экрана. Незнакомые пути показываем как есть. */
const SCREEN_NAMES: Record<string, string> = {
  '/dashboard': 'Главная',
  '/workouts': 'Тренировки',
  '/workouts/new': 'Новая тренировка',
  '/workouts/:id': 'Тренировка',
  '/workouts/:id/edit': 'Редактирование тренировки',
  '/workouts/:id/timer/:id': 'Таймер тренировки',
  '/exercises': 'Упражнения',
  '/exercises/add': 'Новое упражнение',
  '/exercises/edit/:id': 'Редактирование упражнения',
  '/groups': 'Группы',
  '/groups/new': 'Новая группа',
  '/groups/:id': 'Группа',
  '/groups/:id/edit': 'Редактирование группы',
  '/join/:code': 'Вступление в группу',
  '/timer': 'Таймер',
  '/timer/list': 'Таймеры',
  '/timer/add': 'Новый таймер',
  '/timer/edit/:id': 'Редактирование таймера',
  '/timer/workout/:id': 'Таймер',
  '/standards': 'Нормативы',
  '/standards/student/:id': 'Нормативы ученика',
  '/settings': 'Настройки',
  '/settings/analytics': 'Аналитика',
};

const PLATFORM_NAMES: Record<string, string> = { telegram: 'Telegram', web: 'Браузер', unknown: 'Неизвестно' };
const ROLE_NAMES: Record<string, string> = { TRAINER: 'тренер', CLIMBER: 'скалолаз' };

const plural = (n: number, one: string, few: string, many: string) => {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
};

const timeAgo = (iso: string) => {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return 'только что';
  if (minutes < 60) return `${minutes} мин назад`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} ч назад`;
  const days = Math.round(hours / 24);
  return `${days} ${plural(days, 'день', 'дня', 'дней')} назад`;
};

const shortDay = (day: string) =>
  new Date(`${day}T12:00:00`).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });

/** Аналитика приложения. Только для администратора — бэкенд тоже не отдаст данные никому другому. */
export const AnalyticsPage = () => {
  const { user } = useAuth();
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
      .catch((loadError) => { if (!cancelled) setError(errorMessage(loadError, 'Не удалось загрузить аналитику.')); });
    return () => { cancelled = true; };
  }, [days, includeAdmins, isAdmin]);

  if (!isAdmin) return <Navigate to="/settings" replace />;

  return (
    <section className="timer-form-page profile-page analytics-page">
      <p className="timer-eyebrow">НАСТРОЙКИ</p>
      <h1 className="timer-form-title">Аналитика</h1>
      <p className="profile-muted">Видна только тебе. Время — по часовому поясу этого устройства.</p>

      <div className="an-filters">
        <div className="an-segmented" role="group" aria-label="Период">
          {PERIODS.map((period) => (
            <button key={period.days} type="button" aria-pressed={days === period.days}
              className={days === period.days ? 'is-active' : ''} onClick={() => setDays(period.days)}>
              {period.label}
            </button>
          ))}
        </div>
        <label className="an-check">
          <input type="checkbox" checked={includeAdmins} onChange={(e) => setIncludeAdmins(e.target.checked)} />
          Учитывать мои заходы
        </label>
      </div>

      {error && <p className="timer-form-error" role="alert">{error}</p>}
      {!summary && !error && <p className="profile-muted">Загружаем…</p>}
      {summary && <SummaryView summary={summary} />}

      <MailCheck />
    </section>
  );
};

const Tile = ({ value, label, hint }: { value: number; label: string; hint?: string }) => (
  <div className="an-tile">
    <strong>{value.toLocaleString('ru-RU')}</strong>
    <span>{label}</span>
    {hint && <small>{hint}</small>}
  </div>
);

const SummaryView = ({ summary }: { summary: Summary }) => {
  const { totals, active, users, content } = summary;
  const opensPerUser = totals.users ? (totals.opens / totals.users).toFixed(1).replace('.', ',') : '0';
  const platformTotal = summary.platforms.reduce((sum, row) => sum + row.opens, 0);

  return (
    <>
      <h3 className="profile-section-title">За период</h3>
      <div className="an-tiles">
        <Tile value={totals.opens} label="открытий приложения" hint={`≈ ${opensPerUser} на человека`} />
        <Tile value={totals.users} label="активных пользователей" />
        <Tile value={totals.views} label="просмотров экранов" />
        <Tile value={users.new} label="новых пользователей" hint={`всего ${users.total}: тренеров ${users.trainers}, скалолазов ${users.climbers}`} />
      </div>

      <h3 className="profile-section-title">Активные пользователи</h3>
      <div className="an-tiles an-tiles-3">
        <Tile value={active.day} label="за сутки" />
        <Tile value={active.week} label="за 7 дней" />
        <Tile value={active.month} label="за 30 дней" />
      </div>

      {summary.daily.length > 1 && (
        <>
          <h3 className="profile-section-title">Открытия по дням</h3>
          <BarChart
            label="Открытия приложения по дням"
            bars={summary.daily.map((row) => ({
              key: row.day,
              value: row.opens,
              axis: shortDay(row.day),
              tooltip: `${shortDay(row.day)}: ${row.opens} ${plural(row.opens, 'открытие', 'открытия', 'открытий')}, ${row.users} ${plural(row.users, 'человек', 'человека', 'человек')}`,
            }))}
          />
        </>
      )}

      <h3 className="profile-section-title">Во сколько заходят</h3>
      <BarChart
        label="Открытия приложения по часам"
        bars={summary.hours.map((row) => ({
          key: String(row.hour),
          value: row.opens,
          axis: `${row.hour}:00`,
          tooltip: `${row.hour}:00–${row.hour}:59: ${row.opens} ${plural(row.opens, 'открытие', 'открытия', 'открытий')}`,
        }))}
      />

      <h3 className="profile-section-title">Что смотрят</h3>
      {summary.pages.length === 0 ? <p className="profile-muted">Пока нет просмотров.</p> : (
        <table className="an-table">
          <thead><tr><th>Экран</th><th>Просмотры</th><th>Людей</th></tr></thead>
          <tbody>
            {summary.pages.map((row) => (
              <tr key={row.path}>
                <td>{SCREEN_NAMES[row.path] ?? row.path}<small>{row.path}</small></td>
                <td>{row.views}</td>
                <td>{row.users}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <h3 className="profile-section-title">Кто заходил</h3>
      {summary.people.length === 0 ? <p className="profile-muted">За этот период никто не заходил.</p> : (
        <table className="an-table">
          <thead><tr><th>Человек</th><th>Открытий</th><th>Дней</th><th>Был</th></tr></thead>
          <tbody>
            {summary.people.map((person) => (
              <tr key={person.id}>
                <td>
                  {person.name}
                  <small>{[person.username && `@${person.username}`, person.profileType && ROLE_NAMES[person.profileType]].filter(Boolean).join(' · ')}</small>
                </td>
                <td>{person.opens}</td>
                <td>{person.activeDays}</td>
                <td className="an-nowrap">{timeAgo(person.lastSeen)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <h3 className="profile-section-title">Откуда заходят</h3>
      {platformTotal === 0 ? <p className="profile-muted">Пока нет данных.</p> : (
        <div className="an-split">
          {summary.platforms.map((row) => (
            <div key={row.platform} className="an-split-row">
              <span>{PLATFORM_NAMES[row.platform] ?? row.platform}</span>
              <span className="an-split-track"><span style={{ width: `${(row.opens / platformTotal) * 100}%` }} /></span>
              <strong>{Math.round((row.opens / platformTotal) * 100)}%</strong>
            </div>
          ))}
        </div>
      )}

      <h3 className="profile-section-title">Создано за период</h3>
      <div className="an-tiles">
        <Tile value={content.workouts} label="тренировок" />
        <Tile value={content.exercises} label="своих упражнений" />
        <Tile value={content.groups} label="групп" />
        <Tile value={content.standards} label="сдач нормативов" />
      </div>
    </>
  );
};

type Bar = { key: string; value: number; axis: string; tooltip: string };

/** Столбики одной серии: высота — значение, подпись и точное число — во всплывашке при наведении или касании. */
const BarChart = ({ bars, label }: { bars: Bar[]; label: string }) => {
  const [active, setActive] = useState<string | null>(null);
  const max = Math.max(1, ...bars.map((bar) => bar.value));
  const current = bars.find((bar) => bar.key === active);
  // Подписей на оси не больше ~6, чтобы не слипались.
  const step = Math.ceil(bars.length / 6);
  const total = bars.reduce((sum, bar) => sum + bar.value, 0);

  return (
    <figure className="an-chart" aria-label={label}>
      <div className="an-chart-readout" aria-live="polite">
        {current ? current.tooltip : `Всего ${total}. Наведи на столбик или нажми на него, чтобы увидеть число.`}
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
      setState({ message: `Письмо отправлено на ${to}. Проверь и папку «Спам».` });
    } catch (error) {
      setState({ error: errorMessage(error, 'Не удалось отправить письмо.') });
    }
  };

  if (!status) return null;

  return (
    <>
      <h2 className="settings-section-title an-mail-title">Почта</h2>
      <div className="wk-card">
        <span className="wk-card-icon"><Mail size={16} /></span>
        <span className="wk-card-body">
          <strong>{status.configured ? 'Настроена' : 'Не настроена'}</strong>
          <small>Отправитель: {status.from ?? '—'} · ссылки ведут на {status.appUrl}</small>
        </span>
        {status.configured
          ? <CheckCircle2 size={18} className="profile-ok" aria-label="Настроена" />
          : <AlertTriangle size={18} className="an-warn" aria-label="Есть проблемы" />}
      </div>
      {status.problems.length > 0 && (
        <ul className="an-problems">
          {status.problems.map((problem) => <li key={problem}>{problem}</li>)}
          {!status.production && <li>Это не production-сервер: без ключа письма печатаются в консоль.</li>}
        </ul>
      )}
      <form className="timer-form profile-form an-mail-form" onSubmit={send}>
        <label className="timer-field">
          <span>Тестовое письмо</span>
          <input type="email" value={to} onChange={(e) => setTo(e.target.value)} placeholder="куда отправить" autoComplete="email" required />
        </label>
        {state.message && <p className="profile-note" role="status">{state.message}</p>}
        {state.error && <p className="timer-form-error" role="alert">{state.error}</p>}
        <button type="submit" className="timer-primary" disabled={state.sending}>{state.sending ? 'Отправляем…' : 'Отправить'}</button>
      </form>
    </>
  );
};
