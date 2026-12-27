import { Clock } from 'lucide-react';
import { lazy } from 'react';
import ReviewerInbox from '../components/ReviewerInbox';
import { Card, CardContent } from '@project/components/ui/card';
import { useSession } from '../lib/session';
import { ROLE_LABELS } from '../lib/format';
const StudentHome = lazy(() => import('./student/StudentHome'));
import ThesisTable from '../components/ThesisTable';
const StatsPanel = lazy(() => import('../components/StatsPanel'));
import AdminQuickLinks from '../components/AdminQuickLinks';
import GraduateOfficeHome from '../components/GraduateOfficeHome';
import { Section } from '../components/PageHeader';

const INBOX_TITLE: Record<string, string> = {
  professor: 'درخواست‌های راهنمایی، پیشینه، پروپوزال، نسخهٔ نهایی و تمدیدهای منتظر شما',
  group_manager: 'موضوع‌ها، تخصیص استاد، تعیین داور، پروپوزال‌ها و تمدیدهای منتظر گروه',
  graduate_office: 'ایرانداک، همانندجویی، دفاع، کمیسیون، پروپوزال و تمدیدهای منتظر تحصیلات تکمیلی',
  finance: 'درخواست‌های تمدید منتظر تأیید مالی',
  admin: 'همهٔ پرونده‌ها',
};

export default function Home() {
  const { me, role } = useSession();
  if (!role)
    return (
      <Card className="mx-auto max-w-lg">
        <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
          <Clock className="h-10 w-10 text-primary" />
          <h1 className="text-xl font-bold">برای حساب شما نقشی تعیین نشده است</h1>
          <p className="text-sm text-muted-foreground">لطفاً با مدیر سامانه تماس بگیرید تا نقش و گروه آموزشی شما تعیین شود.</p>
        </CardContent>
      </Card>
    );
  if (role === 'student') return <StudentHome />;
  if (role === 'reviewer') return <ReviewerInbox />;
  const date = new Intl.DateTimeFormat('fa-IR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
  return (
    <div className="space-y-8">
      <div className="animate-in-up flex flex-col gap-3 border-b pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <p className="text-xs font-medium text-muted-foreground">{date}</p>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">سلام{me.fullName ? `، ${me.fullName}` : ''}</h1>
          <p className="text-sm text-muted-foreground">{ROLE_LABELS[role]}{me.departmentName ? ` · گروه ${me.departmentName}` : ''}</p>
        </div>
        <span className="inline-flex w-fit items-center gap-2 rounded-full border bg-card px-3 py-1.5 text-xs text-muted-foreground"><span className="h-2 w-2 rounded-full bg-emerald-500" />سامانه فعال است</span>
      </div>
      {role === 'admin' && <Section title="دسترسی سریع"><AdminQuickLinks /></Section>}
      {role === 'graduate_office' ? <GraduateOfficeHome /> : (
        <>
          {['group_manager', 'admin'].includes(role) && <Section title="نمای کلی" hint="وضعیت پرونده‌ها به تفکیک مرحله"><StatsPanel scope={role as 'admin'} /></Section>}
          <Section title={role === 'admin' ? 'همهٔ پرونده‌ها' : 'کارتابل'} hint={INBOX_TITLE[role]}>
            <ThesisTable scope={role as 'professor'} inboxOnly={role !== 'admin'} />
          </Section>
        </>
      )}
      {role === 'graduate_office' && <Section title="نمای کلی" hint="وضعیت همهٔ پرونده‌ها به تفکیک مرحله"><StatsPanel scope="graduate_office" /></Section>}
      {role === 'professor' && <ReviewerInbox hideWhenEmpty />}
    </div>
  );
}
