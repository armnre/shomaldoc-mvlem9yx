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
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span dir="ltr" className="rounded-md bg-white/10 px-2 py-0.5 font-mono text-xs tracking-wider">{t.code}</span>
              <span className="text-xs opacity-80">مرحلهٔ {fa(idx + 1)} از {fa(STAGES.length)} · {STAGES[idx]?.label}</span>
            </div>
            <h1 className="text-xl font-extrabold leading-relaxed md:text-2xl">{t.titleFa || 'عنوان ثبت نشده'}</h1>
            {t.titleEn && <p dir="ltr" className="text-right text-sm opacity-75">{t.titleEn}</p>}
          </div>
          <div className="flex flex-col items-end gap-2">
            <StatusBadge status={t.status} className="border-white/20 bg-white text-sm" />
            {['PROPOSAL_REVIEW', 'EXTENSION_REQUESTED'].includes(t.status) && t.proposalStep && <span className="text-xs opacity-85">در حال بررسی نزد: <b>{STEP_LABELS[t.proposalStep]}</b></span>}
          </div>
        </div>
        <div className="relative mt-5 flex items-center gap-3">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/15"><div className="h-full rounded-full bg-sidebar-primary transition-all" style={{ width: `${Math.max(pct, 4)}%` }} /></div>
          <span className="text-sm font-bold">{fa(pct)}٪</span>
        </div>
      </div>
      <CardContent className="space-y-6 p-4 sm:p-6">
        <Stepper status={t.status} />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Field icon={UserRound} label="دانشجو" value={t.studentName} />
          <Field icon={Hash} label="شماره دانشجویی" value={t.studentNumber && fa(t.studentNumber)} />
          <Field icon={Building2} label="گروه آموزشی" value={t.departmentName} />
          <Field icon={GraduationCap} label="استاد راهنما" value={t.supervisorName} />
          <Field icon={Users} label="استاد مشاور" value={t.advisorName} />
          <Field icon={Tags} label="کلیدواژه‌ها" value={t.keywords} />
        </div>
        <div className="grid gap-4 rounded-xl border border-dashed p-4 sm:grid-cols-2 lg:grid-cols-4">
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

const KINDS = [
  { key: 'topic', label: 'موضوع' },
  { key: 'literature', label: 'پیشینه تحقیق' },
  { key: 'proposal', label: 'پروپوزال' },
  { key: 'final', label: 'نسخهٔ نهایی' },
];
const REVIEW: Record<string, { label: string; cls: string }> = {
  submitted: { label: 'در انتظار بررسی', cls: 'border-amber-200 bg-amber-50 text-amber-800' },
  supervisor_approved: { label: 'تأیید استاد راهنما', cls: 'border-sky-200 bg-sky-50 text-sky-800' },
  approved: { label: 'تأیید شده', cls: 'border-emerald-200 bg-emerald-50 text-emerald-800' },
  revision: { label: 'نیازمند اصلاح', cls: 'border-red-200 bg-red-50 text-red-800' },
  superseded: { label: 'جایگزین شده', cls: 'border-border bg-muted text-muted-foreground' },
};

export function Versions({ versions }: { versions: D['versions'] }) {
  const first = KINDS.find((k) => versions.some((v) => v.kind === k.key && v.isActive))?.key ?? 'topic';
  return (
    <Card dir="rtl">
      <CardHeader className="pb-3"><CardTitle className="section-title"><FileText className="h-5 w-5 text-primary" /> نسخه‌های مدارک</CardTitle></CardHeader>
      <CardContent>
        <Tabs defaultValue={first} dir="rtl">
          <TabsList className="mb-3 h-auto w-full flex-wrap justify-start gap-1 bg-muted/60 p-1">
            {KINDS.map((k) => {
              const n = versions.filter((v) => v.kind === k.key).length;
              return <TabsTrigger key={k.key} value={k.key} className="gap-1.5">{k.label}{n > 0 && <span className="rounded-full bg-primary/10 px-1.5 text-[10px] text-primary">{fa(n)}</span>}</TabsTrigger>;
            })}
          </TabsList>
          {KINDS.map((k) => {
            const list = versions.filter((v) => v.kind === k.key);
            return (
              <TabsContent key={k.key} value={k.key} className="space-y-3 text-right">
                {list.length === 0 && <div className="rounded-xl border border-dashed py-10 text-center text-sm text-muted-foreground">نسخه‌ای ثبت نشده است.</div>}
                {list.map((v) => {
                  const r = REVIEW[v.reviewStatus] ?? { label: v.reviewStatus, cls: 'border-border bg-muted' };
                  return (
                    <details key={v.id} open={v.isActive} className={cn('group rounded-xl border bg-card transition-colors', v.isActive ? 'border-primary/30 shadow-sm' : 'opacity-80')}>
                      <summary className="flex cursor-pointer flex-wrap items-center gap-2 p-3.5 text-sm">
                        <span className="flex h-7 min-w-7 items-center justify-center rounded-lg bg-primary/10 px-1.5 text-xs font-bold text-primary">v{fa(v.versionNumber)}</span>
                        <span className="font-bold">نسخهٔ {fa(v.versionNumber)}</span>
                        {v.isActive && <Badge className="h-5">فعال</Badge>}
                        <span className={cn('chip', r.cls)}>{r.label}</span>
                        <span className="ms-auto flex items-center gap-1 text-xs text-muted-foreground"><UserRound className="h-3.5 w-3.5" />{v.submittedBy}</span>
                      </summary>
                      <div className="space-y-3 border-t p-3.5">
                        <pre dir="rtl" className="rtl-content whitespace-pre-wrap font-sans text-sm leading-8">{v.content}</pre>
                        {v.reviewComment && (
                          <div className="flex gap-2 rounded-lg border-r-4 border-sidebar-primary bg-accent/70 p-3 text-sm text-accent-foreground">
                            <MessageSquareQuote className="h-4 w-4 shrink-0" /><div><b>نظر بررسی‌کننده: </b><span className="rtl-content">{v.reviewComment}</span></div>
                          </div>
                        )}
                        {v.files.length > 0 && <FileLinks files={v.files} />}
                      </div>
                    </details>
                  );
                })}
              </TabsContent>
            );
          })}
        </Tabs>
      </CardContent>
    </Card>
  );
}

const actionTone = (a: string) => /reject|cancel|fail/.test(a) ? 'bg-red-500' : /revision|reschedule/.test(a) ? 'bg-amber-500' : /approve|accept|pass|graduate|record/.test(a) ? 'bg-emerald-500' : 'bg-primary';

export function Timeline({ items, requests }: { items: D['timeline']; requests: D['requests'] }) {
  const RS: Record<string, string> = { pending: 'در انتظار', accepted: 'پذیرفته', rejected: 'رد شده', withdrawn: 'لغو شده' };
  return (
    <Card>
      <CardHeader className="pb-3"><CardTitle className="section-title"><History className="h-5 w-5 text-primary" /> تاریخچهٔ پرونده</CardTitle></CardHeader>
      <CardContent className="space-y-5">
        {requests.length > 0 && (
          <div className="space-y-2 rounded-xl bg-muted/40 p-3">
            <div className="text-xs font-bold text-muted-foreground">درخواست‌های استاد راهنما</div>
            {requests.map((r) => (
              <div key={r.id} className="flex items-center justify-between gap-2 text-sm">
                <span className="font-medium">{r.professorName}</span>
                <span className={cn('chip', r.status === 'accepted' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : r.status === 'rejected' ? 'border-red-200 bg-red-50 text-red-700' : 'border-amber-200 bg-amber-50 text-amber-700')}>{RS[r.status] ?? r.status}</span>
              </div>
            ))}
          </div>
        )}
        <ol className="relative space-y-5 border-r-2 border-border/70 pr-5">
          {items.map((e) => (
            <li key={e.id} className="relative">
              <span className={cn('absolute -right-[27px] top-1 h-3 w-3 rounded-full ring-4 ring-card', actionTone(e.action))} />
              <div className="text-sm font-semibold">{ACTION_LABELS[e.action] ?? e.action}</div>
              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                <span>{e.actorName || '—'} ({ROLE_LABELS[e.role] ?? e.role})</span>
                <DateChip iso={e.at} withTime tone="gray" className="py-0" />
              </div>
              {e.to && e.from !== e.to && <div className="mt-1 text-xs text-muted-foreground">{STATUS[e.from]?.label ?? e.from ?? ''} ← <b className="text-foreground/80">{STATUS[e.to]?.label ?? e.to}</b></div>}
              {e.comment && <div className="rtl-content mt-1.5 rounded-lg bg-muted/50 p-2 text-sm">{e.comment}</div>}
            </li>
          ))}
          {items.length === 0 && <li className="text-sm text-muted-foreground">رویدادی ثبت نشده است.</li>}
        </ol>
      </CardContent>
    </Card>
  );
}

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
