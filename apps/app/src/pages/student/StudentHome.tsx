import { useCallback, useEffect, useState } from 'react';
import { Award, CheckCircle2, FileStack, FolderKanban, History, Hourglass, Info, ListTodo, XCircle } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@project/components/ui/tabs';
import ProposalFileCard from '../../components/ProposalFileCard';
import { thesisDetail, type ThesisDetailOutputType } from 'zitejs/api';
import { Card, CardContent } from '@project/components/ui/card';
import { Skeleton } from '@project/components/ui/skeleton';
import { useSession } from '../../lib/session';
import { errMsg, fa, jalali, STEP_LABELS } from '../../lib/format';
import { DefenseCard } from '../../components/DefenseCard';
import { CaseInfo, ProcessCards, Timeline, Versions } from '../../components/CaseFile';
import TopicForm from './TopicForm';
import ProgramPicker from '../../components/ProgramPicker';
import ApprovalDateCard from '../../components/ApprovalDateCard';
import IranDocSteps from '../../components/IranDocSteps';
import StudentJourney from '../../components/StudentJourney';
import StudentHero from '../../components/StudentHero';
import { Section } from '../../components/PageHeader';
import SupervisorPicker from './SupervisorPicker';
import DocumentSubmit from './DocumentSubmit';
import ProposalWizard from '../../components/ProposalWizard';
import NextActorCard, { CommitteeCard } from '../../components/NextActorCard';
import IranDocForm from './IranDocForm';
import ExtensionForm from './ExtensionForm';
import TopicChangeForm from './TopicChangeForm';
import { DefenseChangesCard, GraduationPanel, LockedBanner, TopicChangesCard } from '../../components/CaseExtras';

const Notice = ({ icon: Icon, title, text, tone = 'text-primary' }: { icon: typeof Info; title: string; text: string; tone?: string }) => (
  <Card className="animate-in-up"><CardContent className="flex items-start gap-4 p-4 sm:p-5">
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted"><Icon className={`h-5 w-5 ${tone}`} /></span>
    <div className="space-y-1"><div className="font-bold">{title}</div><p className="text-sm leading-7 text-muted-foreground">{text}</p></div></CardContent></Card>
);
const TabBtn = ({ value, icon: Icon, label }: { value: string; icon: typeof Info; label: string }) => (
  <TabsTrigger value={value} className="flex-1 gap-2 rounded-lg py-2 data-[state=active]:bg-card data-[state=active]:text-primary data-[state=active]:shadow-sm"><Icon className="h-4 w-4" /><span className="hidden sm:inline">{label}</span><span className="sm:hidden text-xs">{label}</span></TabsTrigger>
);

export default function StudentHome() {
  const { me, token } = useSession();
  const [d, setD] = useState<ThesisDetailOutputType | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(() => { thesisDetail({ token }).then(setD).catch((e) => setError(errMsg(e))); }, [token]);
  useEffect(load, [load]);

  if (!me.eligibleForThesis || !me.departmentId)
    return <Notice icon={Info} title="هنوز امکان ثبت پایان‌نامه ندارید" text="وضعیت اخذ درس پایان‌نامه و گروه آموزشی شما باید توسط مدیر سامانه ثبت شود. پس از آن می‌توانید موضوع خود را ثبت کنید." />;
  if (error) return <p className="text-destructive">{error}</p>;
  if (!d) return <div className="space-y-4"><Skeleton className="h-48" /><Skeleton className="h-72" /></div>;

  const t = d.thesis;
  const s = t?.status ?? 'NONE';
  const active = (k: string) => d.versions.find((v) => v.kind === k && v.isActive);
  const step = STEP_LABELS[t?.proposalStep ?? ''] ?? '';
  const lastIranDoc = d.iranDoc.find((r) => r.isActive) ?? d.iranDoc[0];
  const waiting: Record<string, string> = {
    WAITING_SUPERVISOR: 'درخواست شما برای استاد راهنما ارسال شده و منتظر پاسخ اوست.',
    GROUP_ASSIGNMENT: 'به دلیل رد مکرر، مدیر گروه استاد راهنمای شما را تعیین خواهد کرد.',
    GROUP_REVIEW: 'پیشینه توسط استاد راهنما تأیید شد؛ موضوع و پیشینهٔ شما برای تصویب نزد مدیر گروه است.',
    LITERATURE_SUPERVISOR_REVIEW: 'پیشینه تحقیق نزد استاد راهنما در حال بررسی است.',
    LITERATURE_GROUP_REVIEW: 'پیشینه توسط استاد راهنما تأیید شد و نزد مدیر گروه برای تأیید نهایی است (مرحلهٔ ۲ از ۲).',
    PROPOSAL_REVIEW: `پروپوزال نزد ${step} در حال بررسی است.`,
    IRANDOC_REVIEW: 'اطلاعات ایرانداک نزد تحصیلات تکمیلی در حال بررسی است. پس از تأیید، پایان‌نامهٔ شما مصوب می‌شود.',
    SPECIAL_COMMISSION: 'درخواست شما در نوبت بررسی کمیسیون موارد خاص است.',
    EXTENSION_REQUESTED: `درخواست تمدید نزد ${step} در حال بررسی است.`,
    FINAL_SUPERVISOR_REVIEW: 'نسخهٔ نهایی پایان‌نامه نزد استاد راهنما در حال بررسی است.',
    PLAGIARISM_CHECK: 'پایان‌نامهٔ شما در مرحلهٔ همانندجویی توسط تحصیلات تکمیلی است.',
    REVIEWER_ASSIGNMENT: 'مدیر گروه در حال تعیین داوران پایان‌نامهٔ شماست.',
    REVIEWING: 'پایان‌نامهٔ شما نزد داوران در حال بررسی است.',
    DEFENSE_SCHEDULING: 'داوران پایان‌نامه را قابل دفاع دانسته‌اند. زمان دفاع به‌زودی تعیین می‌شود.',
    DEFENSE_SCHEDULED: t?.defenseDate ? `جلسهٔ دفاع شما ${jalali(t.defenseDate, true)} در ${t.defenseLocation} برگزار می‌شود.` : '',
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <StudentHero t={t} status={s} waitingText={waiting[s] || undefined} name={me.fullName || me.username} />
      <div className="grid items-start gap-5 sm:gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <aside className="space-y-4 lg:sticky lg:top-24 lg:order-2"><StudentJourney status={s} /></aside>
        <Tabs defaultValue="todo" dir="rtl" className="min-w-0 lg:order-1">
          <TabsList className="mb-5 grid h-auto w-full grid-cols-4 gap-1 rounded-xl bg-muted/70 p-1">
            <TabBtn value="todo" icon={ListTodo} label="کارتابل" />
            <TabBtn value="case" icon={FolderKanban} label="پرونده" />
            <TabBtn value="docs" icon={FileStack} label="مدارک" />
            <TabBtn value="history" icon={History} label="تاریخچه" />
          </TabsList>
          <TabsContent value="todo" className="mt-0 space-y-5">
      {['NONE', 'DRAFT', 'SUPERVISOR_REJECTED'].includes(s) && (
        <div className="grid gap-5 xl:grid-cols-2">
          <TopicForm thesis={t} onSaved={load} />
          {t ? <SupervisorPicker onDone={load} rejected={s === 'SUPERVISOR_REJECTED'} /> :
            <Notice icon={Info} title="گام بعد: انتخاب استاد راهنما" text="ابتدا پیش‌نویس موضوع را ذخیره کنید." />}
        </div>
      )}
      {s === 'TOPIC_REVISION' && (
        <div className="grid gap-5 xl:grid-cols-2">
          <TopicForm thesis={t} onSaved={load} />
          <DocumentSubmit kind="topic" lastComment={active('topic')?.reviewComment} onDone={load} />
        </div>
      )}
      {t && ['LITERATURE_REVIEW', 'LITERATURE_REVISION', 'LITERATURE_SUPERVISOR_REVIEW', 'GROUP_REVIEW', 'LITERATURE_GROUP_REVIEW', 'FINAL_SUPERVISOR_REVIEW', 'FINAL_REVISION', 'PLAGIARISM_CHECK', 'DEFENDED', 'THESIS_COMPLETED'].includes(s) && <IranDocSteps thesisId={t.id} onChange={load} />}
      {['LITERATURE_REVIEW', 'LITERATURE_REVISION'].includes(s) && <DocumentSubmit kind="literature" lastComment={active('literature')?.reviewComment} onDone={load} />}
      {['PROPOSAL_DRAFT', 'PROPOSAL_REVISION'].includes(s) && t && <ProposalWizard d={d} onDone={load} />}
      {s === 'IRANDOC_PENDING' && <IranDocForm lastComment={lastIranDoc?.reviewStatus === 'rejected' ? lastIranDoc.reviewComment : undefined} onDone={load} />}
      {s === 'EXTENSION_REQUIRED' && t && <ExtensionForm termsUsed={t.termsUsed} allowedTerms={t.allowedTerms} commissionTerm={me.commissionTermThreshold - 1} onDone={load} />}
      {waiting[s] && !['THESIS_ACTIVE'].includes(s) && <Notice icon={Hourglass} title="فعلاً اقدامی لازم نیست" text="به محض تغییر وضعیت پرونده، از طریق اعلان باخبر می‌شوید. در این فاصله می‌توانید پرونده، مدارک و تاریخچه را مرور کنید." />}
      {s === 'THESIS_ACTIVE' && t && (
        <Notice icon={CheckCircle2} title="پایان‌نامهٔ شما مصوب و فعال است"
          text={`ترم ${fa(t.termsUsed)} از ${fa(t.allowedTerms)} ترم مجاز. پس از تکمیل نگارش، نسخهٔ نهایی را از فرم زیر ارسال کنید.`} />
      )}
      {['THESIS_ACTIVE', 'FINAL_REVISION'].includes(s) && <DocumentSubmit kind="final" lastComment={s === 'FINAL_REVISION' ? (active('final')?.reviewComment || 'لطفاً بر اساس نظرات داوران/همانندجویی، نسخهٔ اصلاح‌شده را ارسال کنید.') : undefined} onDone={load} />}
      {d.topicChangeAllowed && t && <TopicChangeForm currentTitle={t.titleFa} onDone={load} />}
      {s === 'DEFENDED' && t && <Notice icon={Award} title="تبریک! دفاع شما با موفقیت ثبت شد" text={`نمره: ${fa(t.defenseScore ?? 0)} — درجه: ${t.defenseGrade}. صورتجلسه از بخش «جلسهٔ دفاع» قابل دریافت است.`} />}
      {s === 'THESIS_COMPLETED' && <Notice icon={Hourglass} title="پایان‌نامه تکمیل شد" text="تحصیلات تکمیلی به‌زودی فرآیند فارغ‌التحصیلی را آغاز می‌کند." />}
      {t && <LockedBanner t={t} />}
      {t && <GraduationPanel thesisId={t.id} status={s} onChange={load} />}
      {['REJECTED', 'CANCELLED'].includes(s) && <Notice icon={XCircle} tone="text-destructive" title="پرونده بسته شده است" text="جزئیات و علت در تاریخچهٔ پرونده ثبت شده است." />}
          </TabsContent>
          <TabsContent value="case" className="mt-0 space-y-8">
            {t ? <>
              <Section title="مشخصات پرونده">
                <NextActorCard d={d} />
                <div className="grid gap-5 lg:grid-cols-3"><div className="lg:col-span-2"><CaseInfo t={t} /></div><CommitteeCard d={d} /></div>
              </Section>
              <Section title="پروپوزال و تصویب">
              <ProposalFileCard d={d} />
              {t.proposalApprovedAt && <ApprovalDateCard t={t} canEdit={false} onDone={load} />}
              {d.canSetProgram && !['PROPOSAL_DRAFT', 'PROPOSAL_REVISION'].includes(s) && <ProgramPicker thesisId={t.id} initial={{ programId: t.programId, faculty: t.programFaculty, major: t.programMajor }} onDone={load} />}
              </Section>
              <Section title="ایرانداک">
              <IranDocSteps thesisId={t.id} onChange={load} />
              </Section>
              <Section title="دفاع و فرآیندها">
              <DefenseCard d={d} />
              <ProcessCards d={d} />
              <TopicChangesCard items={d.topicChanges} />
              <DefenseChangesCard items={d.defenseChanges} />
              </Section>
            </> : <Notice icon={Info} title="پرونده هنوز ایجاد نشده" text="پس از ثبت موضوع، اطلاعات پرونده اینجا نمایش داده می‌شود." />}
          </TabsContent>
          <TabsContent value="docs" className="mt-0">
            {t ? <Versions versions={d.versions} /> : <Notice icon={Info} title="مدرکی ثبت نشده" text="نسخه‌های موضوع، پیشینه، پروپوزال و نسخهٔ نهایی اینجا نمایش داده می‌شود." />}
          </TabsContent>
          <TabsContent value="history" className="mt-0">
            {t ? <Timeline items={d.timeline} requests={d.requests} /> : <Notice icon={Info} title="رویدادی ثبت نشده" text="تاریخچهٔ اقدامات پرونده اینجا نمایش داده می‌شود." />}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
