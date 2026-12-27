import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { me as fetchMe, logout, type MeOutputType } from 'zitejs/api';
import { Toaster } from '@project/components/ui/sonner';
import { Skeleton } from '@project/components/ui/skeleton';
import { SessionContext } from './lib/session';
import { clearToken, getToken } from './lib/token';
import Layout from './components/Layout';
import LoginScreen from './pages/LoginScreen';
import ForcePasswordChange from './pages/ForcePasswordChange';
import Home from './pages/Home';
const ThesisDetailPage = lazy(() => import('./pages/ThesisDetailPage'));
const ThesesPage = lazy(() => import('./pages/ThesesPage'));
const AdminUsers = lazy(() => import('./pages/admin/AdminUsers'));
const AdminDepartments = lazy(() => import('./pages/admin/AdminDepartments'));
const AdminSettings = lazy(() => import('./pages/admin/AdminSettings'));
const AdminAudit = lazy(() => import('./pages/admin/AdminAudit'));
const AdminTerms = lazy(() => import('./pages/admin/AdminTerms'));
const ProfessorCapacities = lazy(() => import('./pages/admin/ProfessorCapacities'));
const FormsPage = lazy(() => import('./pages/FormsPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const ReportsPage = lazy(() => import('./pages/ReportsPage'));
const AdminConfig = lazy(() => import('./pages/admin/AdminConfig'));
const AccountSupport = lazy(() => import('./pages/AccountSupport'));
import RoleGuard from './components/RoleGuard';

const STAFF = ['professor', 'group_manager', 'graduate_office', 'finance', 'admin'];

export default function App() {
  const [token, setTokenState] = useState(getToken());
  const [me, setMe] = useState<MeOutputType | null>(null);
  const [role, setRoleState] = useState('');

  useEffect(() => {
    document.documentElement.dir = 'rtl';
    document.documentElement.lang = 'fa';
    document.title = 'کاوش‌یار | سامانه مدیریت پایان‌نامه دانشگاه شمال';
    let icon = document.querySelector<HTMLLinkElement>("link[rel='icon']");
    if (!icon) { icon = document.createElement('link'); icon.rel = 'icon'; document.head.appendChild(icon); }
    icon.type = 'image/png';
    icon.href = '/brand/favicon.png';
    if (localStorage.getItem('shomaldoc-theme') === 'dark') document.documentElement.classList.add('dark');
  }, []);

  const refresh = useCallback(async () => {
    if (!token) return;
    try {
      const m = await fetchMe({ token });
      setMe(m);
      const saved = localStorage.getItem('shomaldoc-role') ?? '';
      setRoleState((r) => (m.roles.includes(r) ? r : m.roles.includes(saved) ? saved : m.roles[0] ?? ''));
    } catch {
      clearToken();
      setTokenState('');
      setMe(null);
    }
  }, [token]);
  useEffect(() => { refresh(); }, [refresh]);

  const signOut = useCallback(async () => {
    await logout({ token }).catch(() => undefined);
    clearToken();
    setMe(null);
    setTokenState('');
  }, [token]);

  const setRole = (r: string) => {
    localStorage.setItem('shomaldoc-role', r);
    setRoleState(r);
  };

  if (!token) return <><LoginScreen onSignedIn={() => setTokenState(getToken())} /><Toaster position="top-center" dir="rtl" /></>;
  if (!me) return <FullSkeleton />;

  const value = { token, me, role, setRole, refresh, signOut };
  if (me.mustChangePassword)
    return <SessionContext.Provider value={value}><ForcePasswordChange /><Toaster position="top-center" dir="rtl" /></SessionContext.Provider>;

  return (
    <SessionContext.Provider value={value}>
      <BrowserRouter>
        <Layout>
          <Suspense fallback={<PageSkeleton />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/theses" element={<RoleGuard roles={STAFF}><ThesesPage /></RoleGuard>} />
            <Route path="/thesis/:id" element={<ThesisDetailPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/forms" element={<FormsPage />} />
            <Route path="/reports" element={<RoleGuard roles={['group_manager', 'graduate_office', 'admin']}><ReportsPage /></RoleGuard>} />
            <Route path="/capacities" element={<RoleGuard roles={['graduate_office', 'admin']}><ProfessorCapacities /></RoleGuard>} />
            <Route path="/terms" element={<RoleGuard roles={['graduate_office', 'admin']}><AdminTerms /></RoleGuard>} />
            <Route path="/accounts" element={<RoleGuard roles={['graduate_office']}><AccountSupport /></RoleGuard>} />
            <Route path="/admin/users" element={<RoleGuard roles={['admin']}><AdminUsers /></RoleGuard>} />
            <Route path="/admin/departments" element={<RoleGuard roles={['admin']}><AdminDepartments /></RoleGuard>} />
            <Route path="/admin/settings" element={<RoleGuard roles={['admin']}><AdminSettings /></RoleGuard>} />
            <Route path="/admin/config" element={<RoleGuard roles={['admin']}><AdminConfig /></RoleGuard>} />
            <Route path="/admin/audit" element={<RoleGuard roles={['admin']}><AdminAudit /></RoleGuard>} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          </Suspense>
        </Layout>
      </BrowserRouter>
      <Toaster position="top-center" dir="rtl" />
    </SessionContext.Provider>
  );
}

function FullSkeleton() {
  return (
    <div className="mx-auto max-w-5xl space-y-4 p-8" dir="rtl">
      <Skeleton className="h-12 w-full" />
      <Skeleton className="h-40 w-full" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

function PageSkeleton() {
  return <div className="space-y-4"><Skeleton className="h-10 w-1/3" /><Skeleton className="h-64 w-full" /></div>;
}
