import type { ReactNode } from 'react';
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../features/auth/useAuth";
import type { User } from "../features/auth/auth-context";
import { clearPendingPath, peekPendingPath, rememberPendingPath } from "./pendingPath";
import { useT } from '../i18n/useI18n';

type Props = {
  children: ReactNode;
  /** Если задано — страница доступна только этим ролям, остальных уводим на главную. */
  roles?: NonNullable<User["profileType"]>[];
};

export const ProtectedRoute = ({ children, roles }: Props) => {
  const { user, isLoading } = useAuth();
  const t = useT();
  const location = useLocation();

  if (isLoading) {
    return <div className="auth-loading" role="status">{t.protectedRoute.loadingProfile}</div>;
  }

  if (!user) {
    rememberPendingPath(location.pathname);
    return <Navigate to="/login" replace />;
  }

  if (!user.profileType && location.pathname !== '/choose-role') {
    return <Navigate to="/choose-role" replace />;
  }

  if (user.profileType && location.pathname === '/choose-role') {
    return <Navigate to="/dashboard" replace />;
  }

  if (user.profileType) {
    const pending = peekPendingPath();
    if (pending === location.pathname) clearPendingPath();
    else if (pending) return <Navigate to={pending} replace />;
  }

  if (roles && (!user.profileType || !roles.includes(user.profileType))) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
};
