import { FileText, History, Landmark, CalendarClock, Paperclip, UserRound, Users, Building2, Hash, Tags, GraduationCap, MessageSquareQuote, Download, Clock3 } from 'lucide-react';
import type { ThesisDetailOutputType } from 'zitejs/api';
import { Card, CardContent, CardHeader, CardTitle } from '@project/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@project/components/ui/tabs';
import { Badge } from '@project/components/ui/badge';
import { cn } from '@project/components/lib/utils';
import StatusBadge from './StatusBadge';
import Stepper from './Stepper';
import DateChip, { type DateTone } from './DateChip';
import { ACTION_LABELS, fa, jalali, ROLE_LABELS, STAGES, STATUS, STEP_LABELS } from '../lib/format';

type D = ThesisDetailOutputType;
type T = NonNullable<D['thesis']>;

const Field = ({ icon: Icon, label, value }: { icon: typeof UserRound; label: string; value: string }) => (
  <div className="flex items-start gap-3 rounded-xl border border-border/60 bg-muted/30 p-3">
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><Icon className="h-4 w-4" /></span>
    <div className="min-w-0"><div className="text-[11px] text-muted-foreground">{label}</div><div className="truncate text-sm font-semibold">{value || '—'}</div></div>
  </div>
);
const DateField = ({ label, iso, tone }: { label: string; iso?: string; tone: DateTone }) => (
  <div className="space-y-1.5"><div className="text-[11px] text-muted-foreground">{label}</div><DateChip iso={iso || undefined} tone={iso ? tone : 'gray'} /></div>
);

export function CaseHeader({ t }: { t: T }) {
  const idx = Math.max(0, STAGES.findIndex((s) => s.statuses.includes(t.status)));
  const pct = t.status === 'GRADUATED' ? 100 : Math.round((idx / STAGES.length) * 100);
  return (
    <Card className="animate-in-up overflow-hidden">
      <div className="relative bg-gradient-to-l from-primary via-primary to-[hsl(222_60%_20%)] p-5 text-primary-foreground sm:p-7">
        <div className="pointer-events-none absolute -left-16 -top-16 h-56 w-56 rounded-full bg-sidebar-primary/20 blur-3xl" />
        <div className="relative flex flex-col-reverse items-start gap-3 sm:flex-row sm:justify-between sm:gap-4">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span dir="ltr" className="rounded-md bg-white/10 px-2 py-0.5 font-mono text-xs tracking-wider">{t.code}</span>
              <span className="text-xs opacity-80">مرحلهٔ {fa(idx + 1)} از {fa(STAGES.length)} · {STAGES[idx]?.label}</span>
            </div>
            <h1 className="text-lg font-extrabold leading-relaxed sm:text-xl md:text-2xl">{t.titleFa || 'عنوان ثبت نشده'}</h1>
            {t.titleEn && <p dir="ltr" className="text-right text-sm opacity-75">{t.titleEn}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:flex-col sm:items-end">
            <StatusBadge status={t.status} className="border-white/20 bg-white text-sm" />
            {['PROPOSAL_REVIEW', 'EXTENSION_REQUESTED'].includes(t.status) && t.proposalStep && <span className="text-xs opacity-85">در حال بررسی نزد: <b>{STEP_LABELS[t.proposalStep]}</b></span>}
          </div>
        </div>
        <div className="relative mt-5 flex items-center gap-3">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/15"><div className="h-full rounded-full bg-sidebar-primary transition-all" style={{ width: `${Math.max(pct, 4)}%` }} /></div>
          <span className="text-sm font-bold">{fa(pct)}٪</span>
        </div>
      </div>
      <CardContent className="p-3 sm:p-5">
        <Stepper status={t.status} />
      </CardContent>
    </Card>
  );
}


export function CaseInfo({ t }: { t: T }) {
  return (
    <Card>
      <CardHeader className="pb-3"><CardTitle className="section-title"><FileText className="h-5 w-5 text-primary" /> مشخصات پرونده</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 grid-cols-1 sm:grid-cols-2">
          <Field icon={UserRound} label="دانشجو" value={t.studentName} />
          <Field icon={Hash} label="شماره دانشجویی" value={t.studentNumber && fa(t.studentNumber)} />
          <Field icon={Building2} label="گروه آموزشی" value={t.departmentName} />
          <Field icon={GraduationCap} label="استاد راهنما" value={t.supervisorName} />
          <Field icon={Users} label="استاد مشاور" value={t.advisorName} />
          <Field icon={Tags} label="کلیدواژه‌ها" value={t.keywords} />
        </div>
        <div className="grid gap-4 rounded-xl border border-dashed p-4 grid-cols-2">
          <DateField label="تصویب موضوع" iso={t.topicApprovedAt} tone="sky" />
          <DateField label="تصویب پروپوزال" iso={t.proposalApprovedAt} tone="violet" />
          <DateField label="تصویب نهایی" iso={t.thesisApprovedAt} tone="green" />
          <div className="space-y-1.5">
            <div className="text-[11px] text-muted-foreground">ترم‌های سپری‌شده / مجاز</div>
            {t.thesisApprovedAt
              ? <span className={cn('chip', t.termsUsed >= t.allowedTerms ? 'border-red-200 bg-red-50 text-red-700' : 'border-amber-200 bg-amber-50 text-amber-700')}><Clock3 className="h-3.5 w-3.5" />{fa(t.termsUsed)} از {fa(t.allowedTerms)} ترم</span>
              : <span className="text-sm text-muted-foreground">—</span>}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export { Versions } from './VersionsPanel';
export { Timeline } from './TimelinePanel';

export const FileLinks = ({ files }: { files: { url: string; name: string }[] }) => (
  <div className="flex flex-wrap gap-2">
    {files.map((f) => (
      <a key={f.url} href={f.url} target="_blank" rel="noreferrer" className="inline-flex max-w-full items-center gap-1.5 rounded-lg border bg-card px-2.5 py-1.5 text-xs font-medium text-primary transition-colors hover:border-primary/40 hover:bg-primary/5">
        <Paperclip className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{f.name}</span><Download className="h-3.5 w-3.5 shrink-0 opacity-60" />
      </a>
    ))}
  </div>
);
const RV: Record<string, string> = { submitted: 'در انتظار بررسی', approved: 'تأیید شده', rejected: 'رد شده' };
const EX: Record<string, string> = { commission: 'در انتظار کمیسیون', in_review: 'در حال بررسی', approved: 'تأیید شده', rejected: 'رد شده' };

export function ProcessCards({ d }: { d: D }) {
  if (!d.iranDoc.length && !d.extensions.length) return null;
  return (
    <div className="grid gap-6 md:grid-cols-2">
      {d.iranDoc.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Landmark className="h-4 w-4" /> ایرانداک</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {d.iranDoc.map((r) => (
              <div key={r.id} className={`space-y-2 rounded-lg border p-3 text-sm ${r.isActive ? '' : 'opacity-60'}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>کد پیگیری: <b dir="ltr">{fa(r.trackingCode)}</b></span>
                  <Badge variant={r.reviewStatus === 'rejected' ? 'destructive' : 'outline'}>{RV[r.reviewStatus] ?? r.reviewStatus}</Badge>
                </div>
                <div className="text-muted-foreground">تاریخ ثبت: {jalali(r.registeredOn)}</div>
                {r.reviewComment && <div className="rounded-md bg-accent p-2 text-accent-foreground">{r.reviewComment}</div>}
                <FileLinks files={[...r.receipt, ...r.certificate]} />
              </div>
            ))}
          </CardContent>
        </Card>
      )}
      {d.extensions.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2 text-base"><CalendarClock className="h-4 w-4" /> تمدید و کمیسیون</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {d.extensions.map((e) => (
              <div key={e.id} className="space-y-2 rounded-lg border p-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium">درخواست تمدید (ترم {fa(e.termNumber)}){e.needsCommission && ' — نیازمند کمیسیون'}</span>
                  <Badge variant={e.status === 'rejected' ? 'destructive' : e.status === 'approved' ? 'default' : 'outline'}>{EX[e.status] ?? e.status}</Badge>
                </div>
                <p className="whitespace-pre-wrap">{e.reason}</p>
                {(() => {
                  const steps = e.chain.split(',').filter(Boolean);
                  const live = e.status === 'pending' && d.thesis?.status === 'EXTENSION_REQUESTED';
                  const curIdx = live ? steps.indexOf(d.thesis?.proposalStep ?? '') : -1;
                  return (
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="text-muted-foreground">مسیر تأیید:</span>
                      {steps.map((x, i) => {
                        const done = e.status === 'approved' || (curIdx >= 0 && i < curIdx);
                        const cur = i === curIdx;
                        return (
                          <span key={x} className="flex items-center gap-1.5">
                            <span className={`rounded-full border px-2 py-0.5 ${cur ? 'border-sidebar-primary bg-accent font-bold text-accent-foreground' : done ? 'border-primary/40 bg-primary/10 text-primary' : 'text-muted-foreground'}`}>
                              {done && '✓ '}{STEP_LABELS[x] ?? x}{cur && ' (در انتظار)'}
                            </span>
                            {i < steps.length - 1 && <span className="text-muted-foreground">←</span>}
                          </span>
                        );
                      })}
                    </div>
                  );
                })()}
                {e.commissionNotes && <div className="rounded-md bg-accent p-2 text-accent-foreground">کمیسیون: {e.commissionNotes}</div>}
                {e.decisions && <pre className="whitespace-pre-wrap font-sans text-xs text-muted-foreground">{fa(e.decisions)}</pre>}
                <FileLinks files={[...e.documents, ...e.commissionFiles]} />
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
