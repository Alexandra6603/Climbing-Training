import type { ComponentType } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./features/auth/AuthContext";
import { LoginPage } from "./pages/LoginPage";
import { VerifyEmailPage } from "./pages/VerifyEmailPage";
import { ResetPasswordPage } from "./pages/ResetPasswordPage";
import { DashboardPage } from "./pages/DashboardPage";
import { ProtectedRoute } from "./app/ProtectedRoute";
import { Layout } from "./app/Layout";
import { WorkoutsPage } from "./pages/WorkoutsPage";
import { ExerciseForm } from "./features/exercises/ExerciseForm";
import { ExercisesPage } from "./pages/ExercisesPage";
import { WorkoutForm } from "./features/workouts/WorkoutForm";
import { WorkoutView } from "./features/workouts/WorkoutView";
import { GroupsPage } from "./pages/GroupsPage";
import { GroupDetail } from "./features/groups/GroupDetail";
import { GroupForm } from "./features/groups/GroupForm";
import { JoinGroup } from "./features/groups/JoinGroup";
import { captureTelegramStartParam } from "./app/pendingPath";
import type { User } from "./features/auth/auth-context";
import { TimerPage } from "./pages/TimerPage";
import { GoalsPage } from "./pages/GoalsPage";
import { Timer } from "./features/timer/Timer";
import { TimerList } from "./features/timer/list/TimerList";
import { TimerForm } from "./features/timer/timerForm/TimerForm";
import { StudentStandardsPage } from "./pages/StudentStandardsPage";
import { StandardsPage } from "./pages/StandardsPage";
import { ChooseRolePage } from "./pages/ChooseRolePage";
import { SettingsPage } from "./pages/SettingsPage";
import { AnalyticsPage } from "./pages/AnalyticsPage";
import { AnalyticsTracker } from "./app/AnalyticsTracker";
import { LanguageSync } from "./app/LanguageSync";
import { useI18n } from "./i18n/useI18n";

type AppRoute = {
  path: string;
  Page: ComponentType;
  children?: AppRoute[];
  roles?: NonNullable<User["profileType"]>[];
};

// Ссылка-приглашение из Telegram (?startapp=join_<код>) — запоминаем до входа и выбора роли.
captureTelegramStartParam();

const protectedRoutes: AppRoute[] = [
  { path: "/dashboard", Page: DashboardPage },
  { path: "/workouts", Page: WorkoutsPage },
  { path: "/workouts/new", Page: WorkoutForm },
  { path: "/workouts/:id", Page: WorkoutView },
  { path: "/workouts/:id/edit", Page: WorkoutForm },
  { path: "/workouts/:workoutId/timer/:itemId", Page: Timer },
  { path: "/exercises", Page: ExercisesPage },
  { path: "/exercises/add", Page: ExerciseForm },
  { path: "/exercises/edit/:id", Page: ExerciseForm },
  { path: "/groups", Page: GroupsPage },
  { path: "/groups/new", Page: GroupForm, roles: ["TRAINER"] },
  { path: "/groups/:id", Page: GroupDetail },
  { path: "/groups/:id/edit", Page: GroupForm, roles: ["TRAINER"] },
  { path: "/join/:code", Page: JoinGroup },
  { 
    path: "/timer", 
    Page: TimerPage,
    children: [
      { path: "", Page: () => <Navigate to="list" replace /> },
      { path: "list", Page: TimerList },
      { path: "add", Page: TimerForm },
      { path: "edit/:id", Page: TimerForm },
      { path: "workout/:id", Page: Timer },
    ],
  },
  { path: "/standards", Page: StandardsPage },
  { path: "/standards/student/:userId", Page: StudentStandardsPage, roles: ["TRAINER"] },
  { path: "/goals", Page: GoalsPage },
  { path: "/settings", Page: SettingsPage },
  { path: "/settings/analytics", Page: AnalyticsPage },
];

const renderRoutes = (routes: AppRoute[]) =>
  routes.map(({ path, Page, children, roles }) => {
    const element = (
      <ProtectedRoute roles={roles}>
        <Layout>
          <Page />
        </Layout>
      </ProtectedRoute>
    );

    if (children) {
      return (
        <Route key={path} path={path} element={element}>
          {children.map((child) => (
            <Route
              key={child.path}
              path={child.path}
              element={<child.Page />}
            />
          ))}
        </Route>
      );
    }

    return <Route key={path} path={path} element={element} />;
  });

  function App() {
    // При смене языка страницы перемонтируются: тексты, даты и числа пересчитываются целиком.
    const { language } = useI18n();
    return (
      <AuthProvider>
        <AnalyticsTracker />
        <LanguageSync />
        <Routes key={language}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route
            path="/choose-role"
            element={<ProtectedRoute><ChooseRolePage /></ProtectedRoute>}
          />
  
          {renderRoutes(protectedRoutes)}
  
          <Route path="*" element={<Navigate to="/dashboard" />} />
        </Routes>
      </AuthProvider>
    );
  }

export default App;
