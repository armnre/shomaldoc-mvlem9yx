import { useSession } from '../lib/session';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowRight, Hourglass, LayoutDashboard, FileStack, Gavel, History, Target } from 'lucide-react';
import { OWNER } from '../components/NextStepCard';
import { thesisDetail, type ThesisDetailOutputType } from 'zitejs/api';
import { Skeleton } from '@project/components/ui/skeleton';
import { Card, CardContent, CardHeader, CardTitle } from '@project/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@project/components/ui/tabs';
import ApprovalDateCard from '../components/ApprovalDateCard';
import IranDocSteps from '../components/IranDocSteps';
import ProposalFileCard from '../components/ProposalFileCard';
import { CaseHeader, CaseInfo, ProcessCards, Timeline, Versions } from '../components/CaseFile';
import ActionPanel from '../components/ActionPanel';
import { NextStepHero, CommitteeCard } from '../components/NextActorCard';
import { DefenseChangesCard, GraduationPanel, LockedBanner, TopicChangesCard } from '../components/CaseExtras';
import { DefenseCard, ReviewForm } from '../components/DefenseCard';
import { errMsg } from '../lib/format';

type D = ThesisDetailOutputType;

const TABS = [
  { id: 'overview', label: 'خلاصه و اقدام', icon: LayoutDashboard },
  { id: 'docs', label: 'مدارک و نسخه‌ها', icon: FileStack },
  { id: 'review', label: 'داوری و دفاع', icon: Gavel },
  { id: 'history', label: 'تاریخچه', icon: History },
] as const;

function WaitingNotice({ owner }: { owner: string }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-sky-200 bg-sky-50/70 p-4 text-sm text-sky-900 dark:border-sky-900 dark:bg-sky-950/30 dark:text-sky-100">
      <Hourglass className="h-5 w-5 shrink-0 text-primary" />
      <span>در حال حاضر اقدامی از سوی شما لازم نیست؛ پرونده نزد <b>{owner}</b> است.</span>
    </div>
  );
}

function ProblemCard({ t }: { t: NonNullable<D['thesis']> }) {
  return (
    <Card>
      <CardHeader className="pb-3"><CardTitle className="section-title flex items-center gap-2"><Target className="h-4 w-4 text-primary" />شرح مسئله و اهداف</CardTitle></CardHeader>
      <CardContent className="grid gap-3 text-sm leading-8 md:grid-cols-2">
        <div className="rounded-xl bg-muted/40 p-4"><div className="mb-1 text-xs font-bold text-muted-foreground">بیان مسئله</div><p className="rtl-content whitespace-pre-wrap">{t.problemStatement || '—'}</p></div>
        <div className="rounded-xl bg-muted/40 p-4"><div className="mb-1 text-xs font-bold text-muted-foreground">اهداف</div><p className="rtl-content whitespace-pre-wrap">{t.objectives || '—'}</p></div>
        {t.programName && <p className="text-muted-foreground md:col-span-2">رشته/گرایش: {t.programName}</p>}
      </CardContent>
    </Card>
  );
}

function Overview({ d, load }: { d: D; load: () => void }) {
  const t = d.thesis!;
  const mine = (d.reviews as { id: string; mine?: boolean; verdict?: string }[]).find((r) => r.mine && r.verdict === 'pending');
  return (
    <div className="space-y-4 sm:space-y-5">
      {d.allowedActions.length > 0
        ? <ActionPanel thesisId={t.id} departmentId={t.departmentId} supervisorId={t.supervisorId} actions={d.allowedActions} onDone={load} />
        : OWNER[t.status] && <WaitingNotice owner={OWNER[t.status]} />}
      {mine && t.status === 'REVIEWING' && <ReviewForm reviewId={mine.id} onDone={load} />}
      <GraduationPanel thesisId={t.id} status={t.status} onChange={load} />
      <NextStepHero d={d} />
      <div className="grid gap-4 sm:gap-5 lg:grid-cols-3">
        <div className="space-y-4 sm:space-y-5 lg:col-span-2">
          <CaseInfo t={t} />
          <ProblemCard t={t} />
        </div>
        <div className="space-y-4 sm:space-y-5">
          <CommitteeCard d={d} />
          <IranDocSteps thesisId={t.id} onChange={load} />
          <ApprovalDateCard t={t} canEdit={d.canSetApprovalDate} onDone={load} />
        </div>
      </div>
    </div>
  );
}

export default function ThesisDetailPage() {
  const { token } = useSession();
  const { id } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((x) => x.id === params.get('tab')) ? params.get('tab')! : 'overview';
  const [d, setD] = useState<D | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(() => {
    thesisDetail({ token, thesisId: id }).then(setD).catch((e) => setError(errMsg(e)));
  }, [id, token]);
  useEffect(load, [load]);

  if (error) return <p className="py-12 text-center text-destructive">{error}</p>;
  if (!d) return <div className="space-y-4"><Skeleton className="h-56" /><Skeleton className="h-12" /><Skeleton className="h-64" /></div>;
  if (!d.thesis) return <p className="py-12 text-center text-muted-foreground">پرونده یافت نشد.</p>;
  const t = d.thesis;
  const pending = d.allowedActions.length;

  return (
    <div className="space-y-5">
      <button type="button" onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/'))} className="inline-flex items-center gap-1.5 rounded-full border bg-card px-3 py-1.5 text-sm text-muted-foreground shadow-sm transition-colors hover:text-foreground">
        <ArrowRight className="h-4 w-4" /> بازگشت
      </button>
      <CaseHeader t={t} />
      <LockedBanner t={t} />
      <Tabs value={tab} onValueChange={(v) => setParams((p) => { p.set('tab', v); return p; }, { replace: true })} dir="rtl">
        <div className="sticky top-0 z-20 -mx-1 bg-background/85 px-1 py-2 backdrop-blur">
          <TabsList className="h-auto w-full justify-start gap-1 overflow-x-auto rounded-2xl border bg-card p-1 shadow-sm">
            {TABS.map(({ id: k, label, icon: Icon }) => (
              <TabsTrigger key={k} value={k} className="shrink-0 gap-1.5 rounded-xl px-2.5 py-2 text-xs sm:gap-2 sm:px-3 sm:text-sm data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                <Icon className="h-4 w-4" />{label}
                {k === 'overview' && pending > 0 && <span className="rounded-full bg-amber-500 px-1.5 text-[10px] font-bold text-white">{pending}</span>}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        <TabsContent value="overview" className="mt-4"><Overview d={d} load={load} /></TabsContent>
        <TabsContent value="docs" className="mt-4 space-y-5">
          <ProposalFileCard d={d} />
          <TopicChangesCard items={d.topicChanges} />
          <Versions versions={d.versions} />
        </TabsContent>
        <TabsContent value="review" className="mt-4 space-y-5">
          <DefenseCard d={d} />
          <ProcessCards d={d} />
          <DefenseChangesCard items={d.defenseChanges} />
        </TabsContent>
        <TabsContent value="history" className="mt-4">
          <div className="mx-auto max-w-3xl"><Timeline items={d.timeline} requests={d.requests} /></div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
