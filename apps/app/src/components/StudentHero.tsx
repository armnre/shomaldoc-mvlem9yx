import { ArrowLeftCircle, Hourglass, PartyPopper, UserRound, XCircle } from 'lucide-react';
import type { ThesisDetailOutputType } from 'zitejs/api';
import { cn } from '@project/components/lib/utils';
import StatusBadge from './StatusBadge';
import { OWNER, STUDENT_TODO } from './NextStepCard';
import { fa, STAGES } from '../lib/format';

type T = NonNullable<ThesisDetailOutputType['thesis']>;

/** Single hero for the student: case identity, progress, and the one thing that matters now. */
export default function StudentHero({ t, status, waitingText, name }: { t: T | null; status: string; waitingText?: string; name: string }) {
  const idx = Math.max(0, STAGES.findIndex((s) => s.statuses.includes(status)));
  const pct = status === 'GRADUATED' ? 100 : Math.round((idx / STAGES.length) * 100);
  const todo = STUDENT_TODO[status];
  const closed = ['REJECTED', 'CANCELLED'].includes(status);
  const done = status === 'GRADUATED';
  const Icon = done ? PartyPopper : closed ? XCircle : todo ? ArrowLeftCircle : Hourglass;
  const title = done ? 'فارغ‌التحصیلی شما ثبت شد' : closed ? 'پرونده بسته شده است' : todo ? 'اقدام بعدی شما' : 'در انتظار بررسی';
  const text = done ? 'تمام مراحل با موفقیت به پایان رسید. تبریک!' : closed ? 'علت در تاریخچهٔ پرونده ثبت شده است.'
    : todo ?? waitingText ?? `پرونده نزد «${OWNER[status] ?? 'مسئول مربوط'}» است؛ پس از اقدام، از طریق اعلان باخبر می‌شوید.`;

  return (
    <div className="animate-in-up overflow-hidden rounded-2xl border bg-card shadow-sm">
      <div className="relative bg-gradient-to-l from-primary to-[hsl(222_60%_20%)] px-5 py-6 text-primary-foreground sm:px-7">
        <div className="pointer-events-none absolute -left-16 -top-20 h-56 w-56 rounded-full bg-sidebar-primary/20 blur-3xl" />
        <div className="relative space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {t && <span dir="ltr" className="rounded-md bg-white/10 px-2 py-0.5 font-mono tracking-wider">{t.code}</span>}
            <span className="opacity-80">مرحلهٔ {fa(idx + 1)} از {fa(STAGES.length)} · {STAGES[idx]?.label}</span>
            {t && <StatusBadge status={status} className="mr-auto border-white/20 bg-white" />}
          </div>
          <h1 className="text-lg font-extrabold leading-relaxed sm:text-2xl">{t?.titleFa || `خوش آمدید، ${name}`}</h1>
          {t?.titleEn && <p dir="ltr" className="text-right text-sm opacity-70">{t.titleEn}</p>}
          <div className="flex items-center gap-3 pt-1">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/15"><div className="h-full rounded-full bg-sidebar-primary transition-all duration-700" style={{ width: `${Math.max(pct, 3)}%` }} /></div>
            <span className="text-sm font-bold tabular-nums">{fa(pct)}٪</span>
          </div>
        </div>
      </div>
      <div className={cn('flex items-start gap-3 p-4 sm:p-5', todo && 'bg-accent/40')}>
        <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
          todo ? 'bg-sidebar-primary text-primary' : closed ? 'bg-destructive/10 text-destructive' : 'bg-primary/10 text-primary')}>
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="font-bold">{title}</div>
          <p className="text-sm leading-7 text-muted-foreground">{text}</p>
          {!todo && !closed && !done && OWNER[status] && (
            <p className="flex items-center gap-1 text-xs text-foreground/70"><UserRound className="h-3.5 w-3.5" />مسئول فعلی: {OWNER[status]}</p>
          )}
        </div>
      </div>
    </div>
  );
}
