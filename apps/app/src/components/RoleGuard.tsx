import { Navigate } from 'react-router-dom';
import { useSession } from '../lib/session';

/** Pages outside the active role's scope quietly redirect to that role's home instead of showing an error wall. */
export default function RoleGuard({ roles, children }: { roles: string[]; children: React.ReactNode }) {
  const { role, me } = useSession();
  if (roles.includes(role)) return <>{children}</>;
  // Another of the user's roles may allow it — still send them home; role switcher is in the sidebar.
  void me;
  return <Navigate to="/" replace />;
}
