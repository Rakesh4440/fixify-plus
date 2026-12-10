import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { PageLoader } from '../components/ui/index.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function AuthCallback() {
  const navigate = useNavigate();
  const { loginWithToken } = useAuth();
  const handled = useRef(false);

  useEffect(() => {
    if (handled.current) return;
    handled.current = true;

    // The backend puts the token in the URL fragment (#token=...), which is never sent to servers.
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const query = new URLSearchParams(window.location.search);
    const token = hash.get('token') || query.get('token');

    // Remove the token from the address bar / history right away.
    window.history.replaceState(null, '', window.location.pathname);

    if (!token) {
      navigate('/login?error=google', { replace: true });
      return;
    }

    loginWithToken(token).then((user) => {
      if (user) {
        toast.success(`Signed in as ${user.name}`);
        navigate('/dashboard', { replace: true });
      } else {
        navigate('/login?error=google', { replace: true });
      }
    });
  }, [loginWithToken, navigate]);

  return <PageLoader label="Signing you in…" />;
}
