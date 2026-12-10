import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { PageLoader } from '../ui/index.jsx';
import Forbidden from '../../pages/Forbidden.jsx';

/**
 * Route guard.
 *  - not signed in      -> /login (remembers where the user was going)
 *  - signed in, wrong role -> 403 page
 * The backend enforces the same rules; this only keeps the UI honest.
 */
export default function ProtectedRoute({ roles, children }) {
  const { isAuthenticated, user, status } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (roles && !roles.includes(user?.role)) {
    if (status === 'loading') return <PageLoader label="Checking your access…" />;
    return <Forbidden requiredRoles={roles} />;
  }

  return children || <Outlet />;
}

/** For /login and /register: bounce signed-in users to where they came from. */
export function GuestOnly({ children }) {
  const { isAuthenticated } = useAuth();
  const location = useLocation();
  if (isAuthenticated) {
    const from = location.state?.from;
    const queryNext = new URLSearchParams(location.search).get('next');
    const safeQueryNext = queryNext && queryNext.startsWith('/') && !queryNext.startsWith('//') ? queryNext : null;
    const next = from?.pathname ? `${from.pathname}${from.search || ''}` : safeQueryNext || '/dashboard';
    return <Navigate to={next} replace />;
  }
  return children;
}
