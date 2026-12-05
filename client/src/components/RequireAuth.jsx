import { Navigate, useLocation } from 'react-router-dom';
import { useApp } from '../context/AppContext.jsx';

// Sends visitors who are not logged in to the welcome/login page, and remembers where they wanted to go.
export default function RequireAuth({ children }) {
  const { user, ready } = useApp();
  const location = useLocation();
  if (user) return children;
  if (!ready) return <p role="status" className="p-10 text-center text-lg">Loading...</p>;
  return (
    <Navigate
      to={location.pathname === '/' ? '/welcome' : '/login'}
      replace
      state={{ from: location.pathname + location.search }}
    />
  );
}