import { useSession } from '../lib/session';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, Hourglass } from 'lucide-react';
import { OWNER } from '../components/NextStepCard';
import { thesisDetail, type ThesisDetailOutputType } from 'zitejs/api';
import { Skeleton } from '@project/components/ui/skeleton';
import { Card, CardContent, CardHeader, CardTitle } from '@project/components/ui/card';
import ApprovalDateCard from '../components/ApprovalDateCard';
import ProposalFileCard from '../components/ProposalFileCard';
import { CaseHeader, ProcessCards, Timeline, Versions } from '../components/CaseFile';
import ActionPanel from '../components/ActionPanel';
import NextActorCard from '../components/NextActorCard';
import { DefenseChangesCard, GraduationPanel, LockedBanner, TopicChangesCard } from '../components/CaseExtras';
import { DefenseCard, ReviewForm } from '../components/DefenseCard';
import { errMsg } from '../lib/format';

export default function ThesisDetailPage() {
  const { token } = useSession();
  const { id } = useParams();
  const navigate = useNavigate();
  const [d, setD] = useState<ThesisDetailOutputType | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(() => {
    thesisDetail({ token,  thesisId: id }).then(setD).catch((e) => setError(errMsg(e)));
  }, [id, token]);
  useEffect(load, [load]);

  if (error) return <p className="py-12 text-center text-destructive">{error}</p>;
  if (!d) return <div className="space-y-4"><Skeleton className="h-56" /><Skeleton className="h-64" /></div>;
  if (!d.thesis) return <p className="py-12 text-center text-muted-foreground">پرونده یافت نشد.</p>;
  const t = d.thesis;
  return (
    <div className="space-y-5 sm:space-y-6">
      <button type="button" onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/'))} className="inline-flex items-center gap-1.5 rounded-full border bg-card px-3 py-1.5 text-sm text-muted-foreground shadow-sm transition-colors hover:text-foreground">
        <ArrowRight className="h-4 w-4" /> بازگشت
      </button>
      <CaseHeader t={t} />
      <LockedBanner t={t} />
      {!d.allowedActions.length && OWNER[t.status] && (
        <div className="flex items-center gap-3 rounded-2xl border border-sky-200 bg-sky-50/70 p-4 text-sm text-sky-900 dark:border-sky-900 dark:bg-sky-950/30 dark:text-sky-100">
          <Hourglass className="h-5 w-5 shrink-0 text-primary" />
          <span>در حال حاضر اقدامی از سوی شما لازم نیست؛ پرونده نزد <b>{OWNER[t.status]}</b> است.</span>
        </div>
      )}
      <ActionPanel thesisId={t.id} departmentId={t.departmentId} supervisorId={t.supervisorId} actions={d.allowedActions} onDone={load} />
      {(() => { const mine = d.reviews.find((r) => r.mine && r.verdict === 'pending'); return mine && t.status === 'REVIEWING' ? <ReviewForm reviewId={mine.id} onDone={load} /> : null; })()}
      <ProposalFileCard d={d} />
      <ApprovalDateCard t={t} canEdit={d.canSetApprovalDate} onDone={load} />
      <DefenseCard d={d} />
      <GraduationPanel thesisId={t.id} status={t.status} onChange={load} />
      <TopicChangesCard items={d.topicChanges} />
      <DefenseChangesCard items={d.defenseChanges} />
      <NextActorCard d={d} />
      <ProcessCards d={d} />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader><CardTitle className="section-title">شرح مسئله و اهداف</CardTitle></CardHeader>
            <CardContent className="space-y-4 text-sm leading-8">
              <div><div className="mb-1 text-xs font-bold text-muted-foreground">بیان مسئله</div><p className="rtl-content whitespace-pre-wrap">{t.problemStatement || '—'}</p></div>
              <div><div className="mb-1 text-xs font-bold text-muted-foreground">اهداف</div><p className="rtl-content whitespace-pre-wrap">{t.objectives || '—'}</p></div>
              {t.programName && <p className="text-muted-foreground">رشته/گرایش: {t.programName}</p>}
            </CardContent>
          </Card>
          <Versions versions={d.versions} />
        </div>
        <Timeline items={d.timeline} requests={d.requests} />
      </div>
    </div>
  );
}
